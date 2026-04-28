<?php
/**
 * AJAX handlers.
 *
 * Two endpoints:
 *   wp_ajax_wcmd_search  — product search (name, ID, SKU)
 *   wp_ajax_wcmd_fetch   — fetch product + meta
 *
 * Both are admin-only (no _nopriv variant).
 *
 * @package WCMetaDebugger
 */

declare( strict_types=1 );

namespace WCMetaDebugger;

/**
 * Class Ajax
 */
class Ajax {

	/** Nonce action name — must match what Assets:: creates. */
	const NONCE_KEY = 'wcmd_nonce';

	/** Prefix for all AJAX actions. */
	const ACTION_PREFIX = 'wcmd_';

	/** Keys that must never appear in output regardless of mode. */
	const BLOCKED_KEY_FRAGMENTS = [
		'_transient_',
		'_site_transient_',
		'session_tokens',
		'_user_meta',
		'auth_cookie',
		'_password',
		'secret_key',
	];

	/** Max products returned per search. */
	const SEARCH_LIMIT = 20;

	/**
	 * Register wp_ajax hooks.
	 */
	public function register(): void {
		add_action( 'wp_ajax_' . self::ACTION_PREFIX . 'search', [ $this, 'handle_search' ] );
		add_action( 'wp_ajax_' . self::ACTION_PREFIX . 'fetch',  [ $this, 'handle_fetch' ] );
	}

	// ── Search ─────────────────────────────────────────────────────────────────

	/**
	 * Search products by name, ID, or SKU.
	 */
	public function handle_search(): void {
		$this->verify_request();

		$raw    = sanitize_text_field( wp_unslash( $_POST['search'] ?? '' ) );
		$search = trim( $raw );
		$ids    = [];

		if ( is_numeric( $search ) && (int) $search > 0 ) {
			// Direct ID lookup — fast path.
			$ids = [ (int) $search ];
		} else {
			// Title search.
			$title_query = get_posts(
				[
					'post_type'      => 'product',
					'post_status'    => [ 'publish', 'draft', 'private', 'pending' ],
					'posts_per_page' => self::SEARCH_LIMIT,
					's'              => $search,
					'fields'         => 'ids',
					'no_found_rows'  => true,
				]
			);
			$ids = array_map( 'intval', $title_query );

			// SKU search (only when query is non-empty — blank SKU search is too broad).
			if ( $search ) {
				$sku_query = new \WP_Query(
					[
						'post_type'      => 'product',
						'post_status'    => [ 'publish', 'draft', 'private', 'pending' ],
						'posts_per_page' => 10,
						'fields'         => 'ids',
						'no_found_rows'  => true,
						'meta_query'     => [ // phpcs:ignore WordPress.DB.SlowDBQuery
							[
								'key'     => '_sku',
								'value'   => $search,
								'compare' => 'LIKE',
							],
						],
					]
				);
				$ids = array_unique( array_merge( $ids, array_map( 'intval', $sku_query->posts ) ) );
			}
		}

		// Blank search — return newest products.
		if ( ! $search && empty( $ids ) ) {
			$ids = get_posts(
				[
					'post_type'      => 'product',
					'post_status'    => 'publish',
					'posts_per_page' => self::SEARCH_LIMIT,
					'orderby'        => 'date',
					'order'          => 'DESC',
					'fields'         => 'ids',
					'no_found_rows'  => true,
				]
			);
			$ids = array_map( 'intval', $ids );
		}

		$results = [];
		foreach ( array_slice( $ids, 0, self::SEARCH_LIMIT ) as $id ) {
			$product = wc_get_product( $id );
			if ( ! $product ) {
				continue;
			}
			$results[] = [
				'id'     => $id,
				'title'  => $product->get_name(),
				'sku'    => $product->get_sku() ?: '',
				'type'   => $product->get_type(),
				'status' => $product->get_status(),
			];
		}

		wp_send_json_success( $results );
	}

	// ── Fetch ──────────────────────────────────────────────────────────────────

	/**
	 * Fetch product info + meta for a given product and mode.
	 */
	public function handle_fetch(): void {
		$this->verify_request();

		$product_id = absint( $_POST['product_id'] ?? 0 );
		$mode       = sanitize_key( $_POST['mode'] ?? 'all' );

		if ( ! $product_id ) {
			wp_send_json_error( esc_html__( 'Invalid product ID.', WCMD_TEXT ) );
		}

		$product = wc_get_product( $product_id );
		if ( ! $product ) {
			wp_send_json_error( esc_html__( 'Product not found.', WCMD_TEXT ) );
		}

		$meta       = $this->collect_meta( $product_id, $mode );
		$acf_groups = $this->collect_acf_groups( $product_id );

		$thumbnail_id = (int) get_post_thumbnail_id( $product_id );
		$thumb_url    = $thumbnail_id ? (string) wp_get_attachment_image_url( $thumbnail_id, 'thumbnail' ) : '';

		wp_send_json_success(
			[
				'product'    => [
					'id'         => $product_id,
					'name'       => $product->get_name(),
					'type'       => $product->get_type(),
					'status'     => $product->get_status(),
					'sku'        => $product->get_sku() ?: '',
					'price_html' => $product->get_price_html(),
					'thumb'      => $thumb_url,
					'stock'      => $product->get_stock_status(),
				],
				'meta'       => $meta,
				'acf_groups' => $acf_groups,
				'total'      => count( $meta ),
			]
		);
	}

	// ── Meta collection ────────────────────────────────────────────────────────

	/**
	 * Collect meta based on selected mode.
	 *
	 * @param int    $product_id Product post ID.
	 * @param string $mode       all | woo | acf | postmeta | none.
	 * @return array<string,mixed>
	 */
	private function collect_meta( int $product_id, string $mode ): array {
		$meta = [];

		switch ( $mode ) {
			case 'acf':
				if ( function_exists( 'get_fields' ) ) {
					$acf = get_fields( $product_id );
					if ( is_array( $acf ) ) {
						$meta = $acf;
					}
				}
				break;

			case 'woo':
				foreach ( get_post_meta( $product_id ) as $key => $values ) {
					if ( ! $this->is_key_allowed( $key ) ) {
						continue;
					}
					if ( str_starts_with( $key, '_' ) ) {
						$meta[ $key ] = maybe_unserialize( $values[0] );
					}
				}
				break;

			case 'postmeta':
				foreach ( get_post_meta( $product_id ) as $key => $values ) {
					if ( ! $this->is_key_allowed( $key ) ) {
						continue;
					}
					if ( ! str_starts_with( $key, '_' ) ) {
						$meta[ $key ] = maybe_unserialize( $values[0] );
					}
				}
				break;

			case 'none':
				// Intentionally empty.
				break;

			default: // 'all'
				foreach ( get_post_meta( $product_id ) as $key => $values ) {
					if ( ! $this->is_key_allowed( $key ) ) {
						continue;
					}
					$meta[ $key ] = maybe_unserialize( $values[0] );
				}
				// Overlay ACF field labels when ACF is active.
				if ( function_exists( 'get_fields' ) ) {
					$acf = get_fields( $product_id );
					if ( is_array( $acf ) ) {
						$meta = array_merge( $meta, $acf );
					}
				}
				break;
		}

		return $meta;
	}

	/**
	 * Collect ACF field → group mapping for categorisation on the frontend.
	 *
	 * @param int $product_id Product post ID.
	 * @return array<string,string> { field_name => group_title }
	 */
	private function collect_acf_groups( int $product_id ): array {
		$map = [];

		if ( ! function_exists( 'acf_get_field_groups' ) ) {
			return $map;
		}

		$groups = acf_get_field_groups( [ 'post_id' => $product_id ] );
		foreach ( (array) $groups as $group ) {
			$fields = acf_get_fields( $group['key'] );
			if ( ! is_array( $fields ) ) {
				continue;
			}
			foreach ( $fields as $field ) {
				$map[ $field['name'] ] = $group['title'];
			}
		}

		return $map;
	}

	// ── Helpers ────────────────────────────────────────────────────────────────

	/**
	 * Verify nonce + capability. Dies on failure.
	 */
	private function verify_request(): void {
		check_ajax_referer( self::NONCE_KEY, 'nonce' );

		if ( ! current_user_can( 'administrator' ) ) {
			wp_die( -1, '', [ 'response' => 403 ] );
		}
	}

	/**
	 * Returns false for keys that should never be exposed.
	 *
	 * @param string $key Meta key to check.
	 */
	private function is_key_allowed( string $key ): bool {
		foreach ( self::BLOCKED_KEY_FRAGMENTS as $fragment ) {
			if ( str_contains( $key, $fragment ) ) {
				return false;
			}
		}
		return true;
	}
}
