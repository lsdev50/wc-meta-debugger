<?php
/**
 * Frontend HTML output.
 *
 * Renders the panel markup in wp_footer — admin only.
 * All user-facing strings go through esc_html__() for i18n.
 *
 * @package WCMetaDebugger
 */

declare( strict_types=1 );

namespace WCMetaDebugger;

/**
 * Class Frontend
 */
class Frontend {

	/**
	 * Register hooks.
	 */
	public function register(): void {
		add_action( 'wp_footer', [ $this, 'render' ] );
	}

	/**
	 * Render all panel markup.
	 * Priority 99 ensures it sits after theme footer content.
	 */
	public function render(): void {
		if ( ! current_user_can( 'administrator' ) ) {
			return;
		}
		?>
		<?php /* ── Toggle Button ─────────────────────────────────────────────── */ ?>
		<button
			id="wcmd-toggle"
			class="wcmd-toggle"
			title="<?php esc_attr_e( 'Meta Debugger (Ctrl+Shift+D)', WCMD_TEXT ); ?>"
			aria-label="<?php esc_attr_e( 'Open Meta Debugger', WCMD_TEXT ); ?>"
			aria-controls="wcmd-panel"
			aria-expanded="false"
		>
			<?php echo $this->icon( 'bug' ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
		</button>

		<?php /* ── Overlay ──────────────────────────────────────────────────── */ ?>
		<div id="wcmd-overlay" class="wcmd-overlay" aria-hidden="true"></div>

		<?php /* ── Side Panel ───────────────────────────────────────────────── */ ?>
		<aside
			id="wcmd-panel"
			class="wcmd-panel"
			role="complementary"
			aria-label="<?php esc_attr_e( 'Product Meta Debugger', WCMD_TEXT ); ?>"
			aria-hidden="true"
		>
			<?php $this->render_header(); ?>
			<?php $this->render_search(); ?>
			<?php $this->render_tabs(); ?>

			<div id="wcmd-product-card" class="wcmd-product-card" hidden aria-live="polite"></div>

			<?php $this->render_filter_row(); ?>

			<div id="wcmd-workspace" class="wcmd-workspace">
				<div class="wcmd-explorer-pane">
					<div
						id="wcmd-content"
						class="wcmd-content"
						role="region"
						aria-label="<?php esc_attr_e( 'Meta data', WCMD_TEXT ); ?>"
						aria-live="polite"
					></div>
				</div>

				<aside
					id="wcmd-inspector"
					class="wcmd-inspector"
					aria-label="<?php esc_attr_e( 'Selected value inspector', WCMD_TEXT ); ?>"
					hidden
				>
					<div class="wcmd-inspector-topbar">
						<div class="wcmd-segmented" role="tablist" aria-label="<?php esc_attr_e( 'Value view mode', WCMD_TEXT ); ?>">
							<button id="wcmd-view-raw" class="wcmd-segment is-active" data-view="raw" role="tab" aria-selected="true" title="<?php esc_attr_e( 'Raw value', WCMD_TEXT ); ?>" aria-label="<?php esc_attr_e( 'Raw value', WCMD_TEXT ); ?>"><?php echo $this->icon( 'scan-search', 14 ); // phpcs:ignore WordPress.Security.EscapeOutput ?></button>
							<button id="wcmd-view-rendered" class="wcmd-segment" data-view="rendered" role="tab" aria-selected="false" title="<?php esc_attr_e( 'Rendered HTML', WCMD_TEXT ); ?>" aria-label="<?php esc_attr_e( 'Rendered HTML', WCMD_TEXT ); ?>"><?php echo $this->icon( 'eye', 14 ); // phpcs:ignore WordPress.Security.EscapeOutput ?></button>
							<button id="wcmd-view-json" class="wcmd-segment" data-view="json" role="tab" aria-selected="false" title="<?php esc_attr_e( 'JSON view', WCMD_TEXT ); ?>" aria-label="<?php esc_attr_e( 'JSON view', WCMD_TEXT ); ?>"><?php echo $this->icon( 'code-2', 14 ); // phpcs:ignore WordPress.Security.EscapeOutput ?></button>
						</div>
					</div>

					<div id="wcmd-node-meta" class="wcmd-node-meta"></div>

					<div id="wcmd-node-preview" class="wcmd-node-preview"></div>
				</aside>
			</div>

			<?php $this->render_footer(); ?>
		</aside>

		<?php /* ── Value Modal ──────────────────────────────────────────────── */ ?>
		<div
			id="wcmd-modal"
			class="wcmd-modal"
			role="dialog"
			aria-modal="true"
			aria-labelledby="wcmd-modal-title"
			aria-hidden="true"
		>
			<div class="wcmd-modal-box">
				<div class="wcmd-modal-header">
					<code id="wcmd-modal-title" class="wcmd-modal-key"></code>
					<button class="wcmd-icon-btn wcmd-modal-close" aria-label="<?php esc_attr_e( 'Close value viewer', WCMD_TEXT ); ?>">
						<?php echo $this->icon( 'x' ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
					</button>
				</div>
				<pre id="wcmd-modal-value" class="wcmd-modal-value" tabindex="0"></pre>
				<div class="wcmd-modal-footer">
					<button id="wcmd-modal-copy" class="wcmd-btn-primary" data-value="">
						<?php echo $this->icon( 'copy', 13 ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
						<?php esc_html_e( 'Copy JSON', WCMD_TEXT ); ?>
					</button>
				</div>
			</div>
		</div>
		<?php
	}

	// ── Partials ───────────────────────────────────────────────────────────────

	private function render_header(): void {
		?>
		<header class="wcmd-header">
			<div class="wcmd-header-brand">
				<div class="wcmd-brand-icon" aria-hidden="true">
					<?php echo $this->icon( 'search', 14 ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
				</div>
				<div>
					<p class="wcmd-brand-name"><?php esc_html_e( 'Meta Debugger', WCMD_TEXT ); ?></p>
					<p class="wcmd-brand-sub"><?php esc_html_e( 'WooCommerce Inspector', WCMD_TEXT ); ?></p>
				</div>
			</div>
			<div class="wcmd-header-actions">
				<div class="wcmd-dock-switch" role="tablist" aria-label="<?php esc_attr_e( 'Panel dock position', WCMD_TEXT ); ?>">
					<button id="wcmd-dock-right" class="wcmd-dock-btn is-active" data-layout="right" role="tab" aria-selected="true" title="<?php esc_attr_e( 'Dock right', WCMD_TEXT ); ?>" aria-label="<?php esc_attr_e( 'Dock right', WCMD_TEXT ); ?>"><?php echo $this->icon( 'panel-right', 14 ); // phpcs:ignore WordPress.Security.EscapeOutput ?></button>
					<button id="wcmd-dock-bottom" class="wcmd-dock-btn" data-layout="bottom" role="tab" aria-selected="false" title="<?php esc_attr_e( 'Dock bottom', WCMD_TEXT ); ?>" aria-label="<?php esc_attr_e( 'Dock bottom', WCMD_TEXT ); ?>"><?php echo $this->icon( 'panel-bottom', 14 ); // phpcs:ignore WordPress.Security.EscapeOutput ?></button>
				</div>
				<a
					id="wcmd-edit-link"
					class="wcmd-edit-btn"
					href="#"
					target="_blank"
					rel="noopener noreferrer"
					title="<?php esc_attr_e( 'Edit product in wp-admin', WCMD_TEXT ); ?>"
				>
					<?php echo $this->icon( 'external-link', 12 ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
					<?php esc_html_e( 'Edit', WCMD_TEXT ); ?>
				</a>
				<button class="wcmd-icon-btn wcmd-close" aria-label="<?php esc_attr_e( 'Close Meta Debugger', WCMD_TEXT ); ?>">
					<?php echo $this->icon( 'x', 16 ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
				</button>
			</div>
		</header>
		<?php
	}

	private function render_search(): void {
		?>
		<div class="wcmd-search-section">
			<div class="wcmd-search-wrap" role="search">
				<span class="wcmd-input-icon" aria-hidden="true"><?php echo $this->icon( 'search', 14 ); // phpcs:ignore WordPress.Security.EscapeOutput ?></span>
				<input
					type="search"
					id="wcmd-search"
					class="wcmd-input"
					placeholder="<?php esc_attr_e( 'Search by name, ID or SKU…', WCMD_TEXT ); ?>"
					autocomplete="off"
					aria-label="<?php esc_attr_e( 'Search products', WCMD_TEXT ); ?>"
					aria-autocomplete="list"
					aria-controls="wcmd-search-results"
					aria-expanded="false"
					role="combobox"
				>
				<button id="wcmd-search-clear" class="wcmd-search-clear" aria-label="<?php esc_attr_e( 'Clear search', WCMD_TEXT ); ?>" hidden>
					<?php echo $this->icon( 'x', 12 ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
				</button>
			</div>
			<div
				id="wcmd-search-results"
				class="wcmd-search-results"
				role="listbox"
				aria-label="<?php esc_attr_e( 'Product results', WCMD_TEXT ); ?>"
				hidden
			></div>
		</div>
		<?php
	}

	private function render_tabs(): void {
		$tabs = [
			'all'      => __( 'All', WCMD_TEXT ),
			'woo'      => __( 'WooCommerce', WCMD_TEXT ),
			'acf'      => __( 'ACF', WCMD_TEXT ),
			'postmeta' => __( 'Post Meta', WCMD_TEXT ),
			'none'     => __( 'None', WCMD_TEXT ),
		];
		?>
		<div class="wcmd-tabs" role="tablist" aria-label="<?php esc_attr_e( 'Meta view mode', WCMD_TEXT ); ?>">
			<?php foreach ( $tabs as $mode => $label ) : ?>
				<button
					class="wcmd-tab<?php echo 'all' === $mode ? ' active' : ''; ?>"
					data-mode="<?php echo esc_attr( $mode ); ?>"
					role="tab"
					aria-selected="<?php echo 'all' === $mode ? 'true' : 'false'; ?>"
				><?php echo esc_html( $label ); ?></button>
			<?php endforeach; ?>
		</div>
		<?php
	}

	private function render_filter_row(): void {
		?>
		<div class="wcmd-filter-row">
			<div class="wcmd-filter-wrap">
				<span class="wcmd-input-icon" aria-hidden="true"><?php echo $this->icon( 'filter', 13 ); // phpcs:ignore WordPress.Security.EscapeOutput ?></span>
				<input
					type="search"
					id="wcmd-meta-filter"
					class="wcmd-input"
					placeholder="<?php esc_attr_e( 'Filter keys or values…', WCMD_TEXT ); ?>"
					autocomplete="off"
					aria-label="<?php esc_attr_e( 'Filter meta keys and values', WCMD_TEXT ); ?>"
				>
			</div>
			<div class="wcmd-bulk-actions">
				<button id="wcmd-expand-all" class="wcmd-xs-btn" aria-label="<?php esc_attr_e( 'Expand all categories', WCMD_TEXT ); ?>">
					<?php echo $this->icon( 'chevrons-down', 12 ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
					<?php esc_html_e( 'Expand', WCMD_TEXT ); ?>
				</button>
				<button id="wcmd-collapse-all" class="wcmd-xs-btn" aria-label="<?php esc_attr_e( 'Collapse all categories', WCMD_TEXT ); ?>">
					<?php echo $this->icon( 'chevrons-up', 12 ); // phpcs:ignore WordPress.Security.EscapeOutput ?>
					<?php esc_html_e( 'Collapse', WCMD_TEXT ); ?>
				</button>
			</div>
		</div>
		<?php
	}

	private function render_footer(): void {
		?>
		<footer class="wcmd-footer" role="status" aria-live="polite">
			<span id="wcmd-status"><?php esc_html_e( 'Ready', WCMD_TEXT ); ?></span>
			<kbd class="wcmd-kbd">Ctrl+Shift+D</kbd>
		</footer>
		<?php
	}

	// ── SVG Icons (Lucide — MIT licence) ─────────────────────────────────────

	/**
	 * Return an SVG icon string.
	 * All paths are hardcoded — no file I/O, no external requests.
	 *
	 * @param string $name   Icon slug.
	 * @param int    $size   Width/height in px.
	 * @return string        Safe SVG markup.
	 */
	public function icon( string $name, int $size = 16 ): string {
		$s = (int) $size;
		$paths = [
			'bug' => '<path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z"/><path d="M7 14h.01"/><path d="M17 14h.01"/>',
			'x'   => '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
			'search' => '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>',
			'copy'   => '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
			'eye'    => '<path d="M2.062 12.348a1 1 0 0 1 0-.696 10.75 10.75 0 0 1 19.876 0 1 1 0 0 1 0 .696 10.75 10.75 0 0 1-19.876 0"/><circle cx="12" cy="12" r="3"/>',
			'code-2' => '<path d="m18 16 4-4-4-4"/><path d="m6 8-4 4 4 4"/><path d="m14.5 4-5 16"/>',
			'braces' => '<path d="M8 3H7a2 2 0 0 0-2 2v3a3 3 0 0 1-3 3 3 3 0 0 1 3 3v3a2 2 0 0 0 2 2h1"/><path d="M16 3h1a2 2 0 0 1 2 2v3a3 3 0 0 0 3 3 3 3 0 0 0-3 3v3a2 2 0 0 1-2 2h-1"/>',
			'route'  => '<circle cx="6" cy="19" r="2"/><path d="M9 19h8.5a3.5 3.5 0 0 0 0-7H6.5a3.5 3.5 0 0 1 0-7H15"/><circle cx="18" cy="5" r="2"/>',
			'circle-off' => '<path d="m2 2 20 20"/><path d="M8.5 4.5A9.95 9.95 0 0 1 12 4a8 8 0 1 1-8 8c0-1.25.29-2.44.8-3.5"/>',
			'panel-right' => '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M15 4v16"/>',
			'panel-bottom' => '<rect x="3" y="4" width="18" height="16" rx="2"/><path d="M3 15h18"/>',
			'scan-search' => '<path d="M3 7V5a2 2 0 0 1 2-2h2"/><path d="M17 3h2a2 2 0 0 1 2 2v2"/><path d="M21 17v2a2 2 0 0 1-2 2h-2"/><path d="M7 21H5a2 2 0 0 1-2-2v-2"/><circle cx="11" cy="11" r="4"/><path d="m16 16 5 5"/>',
			'fold-vertical' => '<path d="M12 3v18"/><path d="m16 15-4 4-4-4"/><path d="m16 9-4-4-4 4"/>',
			'external-link' => '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
			'filter' => '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
			'chevron-right' => '<polyline points="9 18 15 12 9 6"/>',
			'chevron-down'  => '<polyline points="6 9 12 15 18 9"/>',
			'chevrons-down' => '<polyline points="7 13 12 18 17 13"/><polyline points="7 6 12 11 17 6"/>',
			'chevrons-up'   => '<polyline points="17 11 12 6 7 11"/><polyline points="17 18 12 13 7 18"/>',
			'image'         => '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
			'package'       => '<line x1="16.5" y1="9.4" x2="7.5" y2="4.21"/><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/>',
		];

		$inner = $paths[ $name ] ?? '';
		if ( ! $inner ) {
			return '';
		}

		return sprintf(
			'<svg xmlns="http://www.w3.org/2000/svg" width="%1$d" height="%1$d" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">%2$s</svg>',
			$s,
			$inner // Already safe — hardcoded internal strings.
		);
	}
}
