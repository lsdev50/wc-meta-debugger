<?php
/**
 * Plugin Name:       WC Meta Debugger
 * Plugin URI:        https://github.com/your-org/wc-meta-debugger
 * Description:       Production-grade WooCommerce product meta inspector. Shopify-style nested tree, ACF support, real-time search — admin only, zero frontend impact.
 * Version:           1.0.0
 * Requires at least: 6.3
 * Requires PHP:      8.1
 * Author:            Your Name
 * Author URI:        https://yoursite.com
 * License:           GPL-2.0-or-later
 * License URI:       https://www.gnu.org/licenses/gpl-2.0.html
 * Text Domain:       wc-meta-debugger
 * Domain Path:       /languages
 * Requires Plugins:  woocommerce
 *
 * @package WCMetaDebugger
 */

declare( strict_types=1 );

namespace WCMetaDebugger;

if ( ! defined( 'ABSPATH' ) ) {
	exit;
}

// ── Constants ─────────────────────────────────────────────────────────────────

define( 'WCMD_VERSION',   '1.0.0' );
define( 'WCMD_FILE',      __FILE__ );
define( 'WCMD_DIR',       plugin_dir_path( __FILE__ ) );
define( 'WCMD_URL',       plugin_dir_url( __FILE__ ) );
define( 'WCMD_SLUG',      'wc-meta-debugger' );
define( 'WCMD_TEXT',      'wc-meta-debugger' );

// ── Autoload ──────────────────────────────────────────────────────────────────

spl_autoload_register( function ( string $class ): void {
	$prefix = 'WCMetaDebugger\\';
	$len    = strlen( $prefix );

	if ( strncmp( $prefix, $class, $len ) !== 0 ) {
		return;
	}

	$relative = substr( $class, $len );
	$file     = WCMD_DIR . 'includes/class-' . strtolower( str_replace( [ '\\', '_' ], [ '/', '-' ], $relative ) ) . '.php';

	if ( file_exists( $file ) ) {
		require $file;
	}
} );

// ── Bootstrap ─────────────────────────────────────────────────────────────────

/**
 * Fire up the plugin after all plugins are loaded so WooCommerce is available.
 */
add_action( 'plugins_loaded', function (): void {
	// Hard dependency check.
	if ( ! function_exists( 'WC' ) ) {
		add_action( 'admin_notices', function (): void {
			printf(
				'<div class="notice notice-error"><p>%s</p></div>',
				esc_html__( 'WC Meta Debugger requires WooCommerce to be active.', WCMD_TEXT )
			);
		} );
		return;
	}

	Plugin::instance()->boot();
} );

/**
 * Activation hook — nothing to set up for now but ready for future options.
 */
register_activation_hook( WCMD_FILE, function (): void {
	if ( ! function_exists( 'WC' ) ) {
		deactivate_plugins( plugin_basename( WCMD_FILE ) );
		wp_die( esc_html__( 'WC Meta Debugger requires WooCommerce.', WCMD_TEXT ) );
	}
} );
