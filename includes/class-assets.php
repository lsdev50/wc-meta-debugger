<?php
/**
 * Asset registration and enqueueing.
 *
 * Loads versioned CSS + JS from /assets/ only on frontend for admins.
 *
 * @package WCMetaDebugger
 */

declare( strict_types=1 );

namespace WCMetaDebugger;

/**
 * Class Assets
 */
class Assets {

	/** CSS handle. */
	const CSS_HANDLE = 'wcmd-panel';

	/** JS handle. */
	const JS_HANDLE = 'wcmd-panel';

	/**
	 * Hook into wp_enqueue_scripts.
	 */
	public function register(): void {
		add_action( 'wp_enqueue_scripts', [ $this, 'enqueue' ] );
	}

	/**
	 * Enqueue all assets.
	 */
	public function enqueue(): void {
		// Guard: only for admins on the frontend.
		if ( ! current_user_can( 'administrator' ) ) {
			return;
		}

		$this->enqueue_styles();
		$this->enqueue_scripts();
	}

	/**
	 * Register + enqueue stylesheet.
	 */
	private function enqueue_styles(): void {
		wp_enqueue_style(
			self::CSS_HANDLE,
			WCMD_URL . 'assets/css/panel.css',
			[],
			WCMD_VERSION
		);
	}

	/**
	 * Register + enqueue script with localised config.
	 */
	private function enqueue_scripts(): void {
		wp_enqueue_script(
			self::JS_HANDLE,
			WCMD_URL . 'assets/js/panel.js',
			[],              // No jQuery dependency — vanilla JS.
			WCMD_VERSION,
			true             // Footer.
		);

		// Pass PHP data to JS.
		wp_localize_script(
			self::JS_HANDLE,
			'wcmdConfig',
			[
				'ajaxUrl'   => admin_url( 'admin-ajax.php' ),
				'cssUrl'    => WCMD_URL . 'assets/css/panel.css',
				'nonce'     => wp_create_nonce( Ajax::NONCE_KEY ),
				'adminUrl'  => admin_url(),
				'currentId' => $this->get_current_product_id(),
				'i18n'      => [
					'search_placeholder' => esc_html__( 'Search by name, ID or SKU…', WCMD_TEXT ),
					'filter_placeholder' => esc_html__( 'Filter keys or values…', WCMD_TEXT ),
					'no_products'        => esc_html__( 'No products found', WCMD_TEXT ),
					'no_meta'            => esc_html__( 'No metadata for this mode.', WCMD_TEXT ),
					'ready'              => esc_html__( 'Ready', WCMD_TEXT ),
					'error_load'         => esc_html__( 'Error loading meta', WCMD_TEXT ),
					'max_depth'          => esc_html__( '[max depth]', WCMD_TEXT ),
					'more_items'         => esc_html__( 'more', WCMD_TEXT ),
					'copy'               => esc_html__( 'Copy', WCMD_TEXT ),
					'copied'             => esc_html__( '✓ Copied', WCMD_TEXT ),
					'expand'             => esc_html__( 'Expand', WCMD_TEXT ),
					'collapse'           => esc_html__( 'Collapse', WCMD_TEXT ),
					'toggle_hint'        => esc_html__( 'Ctrl+Shift+D', WCMD_TEXT ),
				],
			]
		);
	}

	/**
	 * Detect the current product ID from the queried object.
	 * Works for standard WooCommerce single product, JetEngine CPT pages, etc.
	 */
	private function get_current_product_id(): int {
		if ( ! is_singular() ) {
			return 0;
		}

		$id = (int) get_queried_object_id();

		if ( $id > 0 && get_post_type( $id ) === 'product' ) {
			return $id;
		}

		return 0;
	}
}
