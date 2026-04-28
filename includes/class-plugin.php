<?php
/**
 * Plugin bootstrap — singleton that wires all modules.
 *
 * @package WCMetaDebugger
 */

declare( strict_types=1 );

namespace WCMetaDebugger;

/**
 * Class Plugin
 */
final class Plugin {

	/** @var Plugin|null */
	private static ?Plugin $instance = null;

	/** Private constructor — use ::instance(). */
	private function __construct() {}

	/**
	 * Return the single instance.
	 */
	public static function instance(): self {
		if ( null === self::$instance ) {
			self::$instance = new self();
		}
		return self::$instance;
	}

	/**
	 * Attach all hooks / load all modules.
	 */
	public function boot(): void {
		// Load translations (ready for future .po files).
		load_plugin_textdomain( WCMD_TEXT, false, dirname( plugin_basename( WCMD_FILE ) ) . '/languages' );

		// AJAX handlers must be available on admin-ajax.php requests.
		( new Ajax() )->register();

		// Only load frontend tooling for administrators on the public site.
		if ( $this->is_target_context() ) {
			( new Assets() )->register();
			( new Frontend() )->register();
		}
	}

	/**
	 * Is this a frontend request from an administrator?
	 * Deliberately excludes wp-admin and REST so we never leak into admin pages.
	 */
	private function is_target_context(): bool {
		return ! is_admin()
			&& ! wp_doing_ajax()
			&& current_user_can( 'administrator' );
	}
}
