/**
 * WC Meta Debugger — Panel Script
 * Version: 1.0.0
 * License: GPL-2.0-or-later
 *
 * Vanilla JS — no jQuery dependency.
 * IIFE module pattern — zero global pollution.
 * All DOM construction via createElement — no innerHTML for user data.
 */

( function ( cfg ) {
	'use strict';

	if ( ! cfg ) {
		return;
	}

	/* =======================================================================
	   STATE
	   ======================================================================= */

	const state = {
		productId:   0,
		mode:        'all',
		metaStore:   {}, // { [key]: rawValue }
		acfGroups:   {}, // { [fieldName]: groupTitle }
		searchTimer: null,
		activeIdx:   -1,
		isLoading:   false,
		requestId:   0,
	};

	/* =======================================================================
	   DOM REFS
	   ======================================================================= */

	const qs  = ( sel, ctx ) => ( ctx || document ).querySelector( sel );
	const qsa = ( sel, ctx ) => ( ctx || document ).querySelectorAll( sel );
	const $id = id => document.getElementById( id );

	const els = {
		toggle:      $id( 'wcmd-toggle' ),
		panel:       $id( 'wcmd-panel' ),
		overlay:     $id( 'wcmd-overlay' ),
		close:       qs( '.wcmd-close', $id( 'wcmd-panel' ) ),
		search:      $id( 'wcmd-search' ),
		searchClear: $id( 'wcmd-search-clear' ),
		results:     $id( 'wcmd-search-results' ),
		tabs:        qsa( '.wcmd-tab' ),
		editLink:    $id( 'wcmd-edit-link' ),
		productCard: $id( 'wcmd-product-card' ),
		metaFilter:  $id( 'wcmd-meta-filter' ),
		content:     $id( 'wcmd-content' ),
		statusEl:    $id( 'wcmd-status' ),
		expandAll:   $id( 'wcmd-expand-all' ),
		collapseAll: $id( 'wcmd-collapse-all' ),
		modal:       $id( 'wcmd-modal' ),
		modalClose:  $id( 'wcmd-panel' ) && qs( '.wcmd-modal-close', $id( 'wcmd-modal' ) ),
		modalTitle:  $id( 'wcmd-modal-title' ),
		modalValue:  $id( 'wcmd-modal-value' ),
		modalCopy:   $id( 'wcmd-modal-copy' ),
	};

	/* =======================================================================
	   PANEL OPEN / CLOSE
	   ======================================================================= */

	function panelOpen() {
		els.panel.classList.add( 'is-open' );
		els.panel.setAttribute( 'aria-hidden', 'false' );
		els.overlay.classList.add( 'is-active' );
		els.overlay.setAttribute( 'aria-hidden', 'false' );
		els.toggle.setAttribute( 'aria-expanded', 'true' );
		els.search.focus();

		if ( ! state.productId ) {
			if ( cfg.currentId ) {
				selectProduct( cfg.currentId );
			} else {
				loadFirstProduct();
			}
		}
	}

	function panelClose() {
		els.panel.classList.remove( 'is-open' );
		els.panel.setAttribute( 'aria-hidden', 'true' );
		els.overlay.classList.remove( 'is-active' );
		els.overlay.setAttribute( 'aria-hidden', 'true' );
		els.toggle.setAttribute( 'aria-expanded', 'false' );
		hideDropdown();
	}

	els.toggle.addEventListener( 'click', () => {
		els.panel.classList.contains( 'is-open' ) ? panelClose() : panelOpen();
	} );

	els.close.addEventListener( 'click', panelClose );
	els.overlay.addEventListener( 'click', panelClose );

	document.addEventListener( 'keydown', function ( e ) {
		const isMac = /Mac/.test( navigator.platform );
		const mod   = isMac ? e.metaKey : e.ctrlKey;

		if ( mod && e.shiftKey && e.key === 'D' ) {
			e.preventDefault();
			els.panel.classList.contains( 'is-open' ) ? panelClose() : panelOpen();
		}

		if ( e.key === 'Escape' ) {
			if ( els.modal.classList.contains( 'is-open' ) ) {
				modalClose();
				return;
			}
			if ( els.panel.classList.contains( 'is-open' ) ) {
				panelClose();
			}
		}
	} );

	/* =======================================================================
	   PRODUCT SEARCH
	   ======================================================================= */

	els.search.addEventListener( 'input', function () {
		const q = this.value.trim();
		els.searchClear.hidden = ! q;
		clearTimeout( state.searchTimer );
		if ( q.length < 1 ) {
			hideDropdown();
			return;
		}
		state.searchTimer = setTimeout( () => fetchProducts( q ), 280 );
	} );

	els.searchClear.addEventListener( 'click', () => {
		els.search.value = '';
		els.searchClear.hidden = true;
		hideDropdown();
		els.search.focus();
	} );

	els.search.addEventListener( 'keydown', function ( e ) {
		const items = qsa( '.wcmd-result-item', els.results );
		if ( ! items.length ) {
			return;
		}
		if ( e.key === 'ArrowDown' ) {
			e.preventDefault();
			state.activeIdx = Math.min( state.activeIdx + 1, items.length - 1 );
			highlightResult( items );
		} else if ( e.key === 'ArrowUp' ) {
			e.preventDefault();
			state.activeIdx = Math.max( state.activeIdx - 1, -1 );
			highlightResult( items );
		} else if ( e.key === 'Enter' && state.activeIdx >= 0 ) {
			e.preventDefault();
			items[ state.activeIdx ].click();
		}
	} );

	document.addEventListener( 'click', e => {
		if ( ! e.target.closest( '.wcmd-search-section' ) ) {
			hideDropdown();
		}
	} );

	function highlightResult( items ) {
		items.forEach( ( el, i ) => {
			el.classList.toggle( 'is-highlighted', i === state.activeIdx );
			el.setAttribute( 'aria-selected', i === state.activeIdx ? 'true' : 'false' );
		} );
	}

	async function fetchProducts( query ) {
		const fd = buildFormData( { action: 'wcmd_search', search: query } );
		try {
			const res  = await fetch( cfg.ajaxUrl, { method: 'POST', body: fd } );
			const json = await res.json();
			renderDropdown( json.success ? json.data : [] );
		} catch {
			renderDropdown( [] );
		}
	}

	function renderDropdown( products ) {
		state.activeIdx = -1;
		els.results.innerHTML = '';
		els.search.setAttribute( 'aria-expanded', 'true' );
		els.results.hidden = false;

		if ( ! products.length ) {
			const d = ce( 'div', { className: 'wcmd-no-results', textContent: cfg.i18n.no_products } );
			els.results.appendChild( d );
			return;
		}

		products.forEach( p => {
			const item = ce( 'div', {
				className: 'wcmd-result-item',
				role: 'option',
				'aria-selected': 'false',
			} );

			const body  = ce( 'div', { className: 'wcmd-result-body' } );
			const title = ce( 'div', { className: 'wcmd-result-title', textContent: p.title } );
			const meta  = ce( 'div', {
				className: 'wcmd-result-meta',
				textContent: '#' + p.id + ( p.sku ? ' · SKU: ' + p.sku : '' ) + ( p.status !== 'publish' ? ' · ' + p.status : '' ),
			} );
			body.append( title, meta );

			const badge = ce( 'span', {
				className: 'wcmd-result-badge ' + ( p.type || '' ),
				textContent: p.type || 'product',
			} );

			item.append( body, badge );
			item.addEventListener( 'click', () => {
				selectProduct( p.id );
				els.search.value      = p.title + ' (#' + p.id + ')' + ( p.sku ? '  SKU: ' + p.sku : '' );
				els.searchClear.hidden = false;
				hideDropdown();
			} );
			els.results.appendChild( item );
		} );
	}

	function hideDropdown() {
		els.results.hidden = true;
		els.results.innerHTML = '';
		els.search.setAttribute( 'aria-expanded', 'false' );
		state.activeIdx = -1;
	}

	/* =======================================================================
	   AUTO LOAD
	   ======================================================================= */

	async function loadFirstProduct() {
		const fd   = buildFormData( { action: 'wcmd_search', search: '' } );
		try {
			const res  = await fetch( cfg.ajaxUrl, { method: 'POST', body: fd } );
			const json = await res.json();
			if ( json.success && json.data.length ) {
				selectProduct( json.data[ 0 ].id );
			} else {
				setStatus( cfg.i18n.no_products );
			}
		} catch {
			setStatus( cfg.i18n.error_load );
		}
	}

	function selectProduct( id ) {
		state.productId       = id;
		els.editLink.href     = cfg.adminUrl + 'post.php?post=' + id + '&action=edit';
		els.metaFilter.value  = '';
		loadMeta();
	}

	/* =======================================================================
	   TABS
	   ======================================================================= */

	els.tabs.forEach( tab => {
		tab.addEventListener( 'click', function () {
			els.tabs.forEach( t => {
				t.classList.remove( 'active' );
				t.setAttribute( 'aria-selected', 'false' );
			} );
			this.classList.add( 'active' );
			this.setAttribute( 'aria-selected', 'true' );
			state.mode = this.dataset.mode;
			if ( state.productId ) {
				loadMeta();
			}
		} );
	} );

	/* =======================================================================
	   LOAD META (AJAX)
	   ======================================================================= */

	async function loadMeta() {
		const requestId = ++state.requestId;
		state.isLoading = true;

		els.productCard.hidden = true;
		els.content.innerHTML  = buildSkeletonHTML();

		const fd = buildFormData( {
			action:     'wcmd_fetch',
			product_id: state.productId,
			mode:       state.mode,
		} );

		try {
			const res  = await fetch( cfg.ajaxUrl, { method: 'POST', body: fd } );
			const json = await res.json();

			if ( requestId !== state.requestId ) {
				return;
			}

			if ( ! json.success ) {
				throw new Error( json.data || 'Request failed' );
			}

			const { product, meta, acf_groups, total } = json.data;
			state.metaStore = meta;
			state.acfGroups = acf_groups || {};

			renderProductCard( product );
			renderMeta( meta );
			setStatus( product.name + ' · ' + total + ' ' + 'keys' );
		} catch ( err ) {
			if ( requestId !== state.requestId ) {
				return;
			}

			els.content.innerHTML = '';
			els.content.appendChild( ce( 'div', { className: 'wcmd-error', textContent: '⚠ ' + err.message } ) );
			setStatus( cfg.i18n.error_load );
		} finally {
			if ( requestId === state.requestId ) {
				state.isLoading = false;
			}
		}
	}

	/* =======================================================================
	   SKELETON
	   ======================================================================= */

	function buildSkeletonHTML() {
		const items = [
			'<div class="wcmd-skeleton wcmd-skel--card"></div>',
			'<div class="wcmd-skeleton wcmd-skel--cat"></div>',
			'<div class="wcmd-skeleton wcmd-skel--item" style="width:82%"></div>',
			'<div class="wcmd-skeleton wcmd-skel--item" style="width:67%"></div>',
			'<div class="wcmd-skeleton wcmd-skel--item" style="width:90%"></div>',
			'<div class="wcmd-skeleton wcmd-skel--cat" style="margin-top:12px"></div>',
			'<div class="wcmd-skeleton wcmd-skel--item" style="width:55%"></div>',
			'<div class="wcmd-skeleton wcmd-skel--item" style="width:73%"></div>',
		];
		return items.join( '' );
	}

	/* =======================================================================
	   PRODUCT CARD
	   ======================================================================= */

	function renderProductCard( product ) {
		els.productCard.innerHTML = '';

		if ( product.thumb ) {
			const img = ce( 'img', {
				className: 'wcmd-card-thumb',
				src:       product.thumb,
				alt:       '',
				loading:   'lazy',
			} );
			els.productCard.appendChild( img );
		} else {
			const ph = ce( 'div', { className: 'wcmd-card-thumb-placeholder' } );
			ph.innerHTML = svgIcon( 'image', 18 );
			els.productCard.appendChild( ph );
		}

		const body    = ce( 'div', { className: 'wcmd-card-body' } );
		const nameEl  = ce( 'div', { className: 'wcmd-card-name', textContent: product.name } );
		const sub     = ce( 'div', { className: 'wcmd-card-sub' } );
		const dot     = ce( 'span', { className: 'wcmd-stock-dot ' + ( product.stock || 'instock' ) } );
		const subText = ce( 'span', {
			textContent: 'ID ' + product.id + ' · ' + product.type + ( product.sku ? ' · ' + product.sku : '' ),
		} );
		sub.append( dot, subText );
		body.append( nameEl, sub );
		els.productCard.appendChild( body );

		const priceEl = ce( 'div', { className: 'wcmd-card-price' } );
		priceEl.innerHTML = product.price_html || '—'; // WC price HTML — already sanitised server-side.
		els.productCard.appendChild( priceEl );

		els.productCard.hidden = false;
	}

	/* =======================================================================
	   META RENDER
	   ======================================================================= */

	function renderMeta( meta ) {
		els.content.innerHTML = '';
		const keys = Object.keys( meta );

		if ( ! keys.length ) {
			const empty = ce( 'div', { className: 'wcmd-empty' } );
			empty.innerHTML = '<span class="wcmd-empty__icon">∅</span><p class="wcmd-empty__title">No metadata</p><p>' + cfg.i18n.no_meta + '</p>';
			els.content.appendChild( empty );
			return;
		}

		const cats = categoriseKeys( keys );

		Object.entries( cats ).forEach( ( [ catId, cat ] ) => {
			if ( ! cat.keys.length ) {
				return;
			}
			els.content.appendChild( buildCategoryEl( cat ) );
		} );

		attachCopyBtns( els.content );
	}

	/**
	 * Categorise keys into woocommerce / acf / postmeta / other.
	 */
	function categoriseKeys( keys ) {
		const cats = {
			woocommerce: { label: 'WooCommerce', abbr: 'WOO', mod: 'woo',      keys: [] },
			acf:         { label: 'ACF Fields',  abbr: 'ACF', mod: 'acf',      keys: [] },
			postmeta:    { label: 'Post Meta',   abbr: 'PM',  mod: 'postmeta', keys: [] },
			other:       { label: 'Other',        abbr: '…',   mod: 'other',    keys: [] },
		};

		const acfFieldNames = new Set( Object.keys( state.acfGroups ) );

		keys.forEach( key => {
			if ( acfFieldNames.has( key ) ) {
				cats.acf.keys.push( key );
			} else if ( key.startsWith( '_' ) ) {
				cats.woocommerce.keys.push( key );
			} else if ( /^[a-z][a-z0-9_]*$/.test( key ) ) {
				cats.postmeta.keys.push( key );
			} else {
				cats.other.keys.push( key );
			}
		} );

		return cats;
	}

	function buildCategoryEl( cat ) {
		const section = ce( 'div', { className: 'wcmd-category' } );

		// Header
		const header  = ce( 'div', {
			className:      'wcmd-cat-header',
			role:           'button',
			tabIndex:       '0',
			'aria-expanded': 'true',
		} );

		const icon    = ce( 'div', { className: 'wcmd-cat-icon wcmd-cat-icon--' + cat.mod, textContent: cat.abbr } );
		const label   = ce( 'span', { className: 'wcmd-cat-label', textContent: cat.label } );
		const count   = ce( 'span', { className: 'wcmd-cat-count', textContent: cat.keys.length } );
		const chevron = ce( 'span', { className: 'wcmd-cat-chevron' } );
		chevron.innerHTML = svgIcon( 'chevron-down', 14 );

		header.append( icon, label, count, chevron );

		const toggleCat = () => {
			const isCollapsed = section.classList.toggle( 'is-collapsed' );
			header.setAttribute( 'aria-expanded', String( ! isCollapsed ) );
		};

		header.addEventListener( 'click', toggleCat );
		header.addEventListener( 'keydown', e => {
			if ( e.key === 'Enter' || e.key === ' ' ) {
				e.preventDefault();
				toggleCat();
			}
		} );

		// Body
		const body = ce( 'div', { className: 'wcmd-cat-body wcmd-meta-list' } );
		cat.keys.forEach( key => body.appendChild( buildMetaRow( key, state.metaStore[ key ] ) ) );

		section.append( header, body );
		return section;
	}

	/* =======================================================================
	   META ROW
	   ======================================================================= */

	function buildMetaRow( key, value ) {
		const type      = getType( value );
		const isComplex = type === 'array' || type === 'object';

		const row = ce( 'div', {
			className: 'wcmd-meta-row',
			'data-key': key,
			'data-type': type,
		} );

		// Key column
		const keyCol  = ce( 'div', { className: 'wcmd-meta-key-col' } );
		const keyEl   = ce( 'span', { className: 'wcmd-meta-key', textContent: key } );
		const pill    = ce( 'span', { className: 'wcmd-type-pill wcmd-type-pill--' + type, textContent: type } );
		keyCol.append( keyEl, pill );

		// Value column
		const valCol = ce( 'div', { className: 'wcmd-meta-val-col' } );

		if ( isComplex ) {
			valCol.appendChild( buildTreeToggle( key, value ) );
		} else {
			const preview = ce( 'span', {
				className: 'wcmd-meta-val-preview wcmd-val--' + type,
				textContent: formatPrimitive( value, type ),
				title:      cfg.i18n.expand || 'Click to view full value',
			} );
			preview.addEventListener( 'click', () => modalOpen( key, value ) );
			valCol.appendChild( preview );
		}

		// Actions
		const actions = ce( 'div', { className: 'wcmd-meta-actions' } );
		const copyBtn = buildCopyBtn( JSON.stringify( value ) );
		actions.appendChild( copyBtn );

		row.append( keyCol, valCol, actions );
		return row;
	}

	/* =======================================================================
	   SHOPIFY-STYLE TREE TOGGLE
	   ======================================================================= */

	function buildTreeToggle( key, value, isSub ) {
		const type    = getType( value );
		const count   = Array.isArray( value ) ? value.length : Object.keys( value ).length;
		const label   = type === 'array' ? '[' + count + ' items]' : '{' + count + ' keys}';

		const wrapper = ce( 'div' );

		const toggleCls = 'wcmd-tree-toggle' + ( isSub ? ' wcmd-tree-toggle--sub' : '' );
		const toggle    = ce( 'button', {
			className:      toggleCls,
			'aria-expanded': 'false',
			'aria-label':   'Expand ' + key,
		} );
		toggle.innerHTML = svgIcon( 'chevron-right', 11, 'wcmd-chevron' ) + label;

		const body = ce( 'div', { className: 'wcmd-tree-body' } );
		let built  = false;

		toggle.addEventListener( 'click', e => {
			e.stopPropagation();
			const isOpen = body.classList.toggle( 'is-open' );
			toggle.classList.toggle( 'is-open', isOpen );
			toggle.setAttribute( 'aria-expanded', String( isOpen ) );
			if ( isOpen && ! built ) {
				body.appendChild( buildTree( value, 0 ) );
				built = true;
			}
		} );

		wrapper.append( toggle, body );
		return wrapper;
	}

	/* =======================================================================
	   RECURSIVE TREE (Shopify connector lines)
	   ======================================================================= */

	const MAX_DEPTH = 8;
	const MAX_ITEMS = 100;

	function buildTree( value, depth ) {
		const root    = ce( 'div', { className: 'wcmd-tree-root' } );
		const isArr   = Array.isArray( value );
		const entries = isArr
			? value.slice( 0, MAX_ITEMS ).map( ( v, i ) => [ i, v ] )
			: Object.entries( value ).slice( 0, MAX_ITEMS );

		const totalEntries = isArr ? value.length : Object.keys( value ).length;

		entries.forEach( ( [ k, v ] ) => {
			const vType     = getType( v );
			const isComplex = vType === 'array' || vType === 'object';

			const node = ce( 'div', { className: 'wcmd-tree-node' } );
			const row  = ce( 'div', { className: 'wcmd-tree-row' } );

			const keySpan = ce( 'span', {
				className:   'wcmd-tree-key',
				textContent: isArr ? '[' + k + ']' : k,
			} );
			const colon = ce( 'span', { className: 'wcmd-tree-colon', textContent: ':' } );
			row.append( keySpan, colon );

			if ( isComplex && depth < MAX_DEPTH ) {
				const subToggle = buildTreeToggle( String( k ), v, true );
				row.appendChild( subToggle );
				node.append( row );
			} else if ( isComplex && depth >= MAX_DEPTH ) {
				const maxEl = ce( 'span', {
					className:   'wcmd-tree-val wcmd-val--null',
					textContent: cfg.i18n.max_depth || '[max depth]',
				} );
				row.appendChild( maxEl );
				node.appendChild( row );
			} else {
				const valSpan = ce( 'span', {
					className:   'wcmd-tree-val wcmd-val--' + vType,
					textContent: formatPrimitive( v, vType ),
				} );
				row.appendChild( valSpan );
				node.appendChild( row );
			}

			root.appendChild( node );
		} );

		if ( totalEntries > MAX_ITEMS ) {
			const more = ce( 'span', {
				className:   'wcmd-tree-more',
				textContent: '… and ' + ( totalEntries - MAX_ITEMS ) + ' ' + ( cfg.i18n.more_items || 'more' ),
			} );
			root.appendChild( more );
		}

		return root;
	}

	/* =======================================================================
	   META FILTER
	   ======================================================================= */

	els.metaFilter.addEventListener( 'input', function () {
		const q = this.value.trim().toLowerCase();

		qsa( '.wcmd-meta-row', els.content ).forEach( row => {
			const key = ( row.dataset.key || '' ).toLowerCase();
			const val = ( qs( '.wcmd-meta-val-col', row ) || {} ).textContent.toLowerCase();
			row.classList.toggle( 'wcmd-meta-row--hidden', !! ( q && ! key.includes( q ) && ! val.includes( q ) ) );
		} );

		// Hide empty categories.
		qsa( '.wcmd-category', els.content ).forEach( cat => {
			const hasVisible = Array.from( qsa( '.wcmd-meta-row', cat ) ).some( r => ! r.classList.contains( 'wcmd-meta-row--hidden' ) );
			cat.style.display = hasVisible ? '' : 'none';
		} );
	} );

	/* =======================================================================
	   EXPAND / COLLAPSE ALL
	   ======================================================================= */

	els.expandAll.addEventListener( 'click', () => {
		qsa( '.wcmd-category', els.content ).forEach( cat => {
			cat.classList.remove( 'is-collapsed' );
			const h = qs( '.wcmd-cat-header', cat );
			if ( h ) { h.setAttribute( 'aria-expanded', 'true' ); }
		} );
	} );

	els.collapseAll.addEventListener( 'click', () => {
		qsa( '.wcmd-category', els.content ).forEach( cat => {
			cat.classList.add( 'is-collapsed' );
			const h = qs( '.wcmd-cat-header', cat );
			if ( h ) { h.setAttribute( 'aria-expanded', 'false' ); }
		} );
	} );

	/* =======================================================================
	   COPY BUTTONS
	   ======================================================================= */

	function buildCopyBtn( jsonValue ) {
		const btn = ce( 'button', { className: 'wcmd-copy-btn', title: 'Copy JSON', 'data-value': jsonValue } );
		btn.innerHTML = svgIcon( 'copy', 10 ) + ' ' + ( cfg.i18n.copy || 'Copy' );
		btn.addEventListener( 'click', function ( e ) {
			e.stopPropagation();
			navigator.clipboard.writeText( this.dataset.value ).then( () => {
				const orig = this.innerHTML;
				this.textContent = cfg.i18n.copied || '✓ Copied';
				this.classList.add( 'is-copied' );
				setTimeout( () => { this.innerHTML = orig; this.classList.remove( 'is-copied' ); }, 1600 );
			} );
		} );
		return btn;
	}

	function attachCopyBtns( ctx ) {
		// Already attached via buildCopyBtn — no-op kept for safety.
		void ctx;
	}

	/* =======================================================================
	   VALUE MODAL
	   ======================================================================= */

	function modalOpen( key, value ) {
		els.modalTitle.textContent   = key;
		els.modalValue.textContent   = JSON.stringify( value, null, 2 );
		els.modalCopy.dataset.value  = JSON.stringify( value );
		els.modal.classList.add( 'is-open' );
		els.modal.setAttribute( 'aria-hidden', 'false' );
		if ( els.modalClose ) { els.modalClose.focus(); }
	}

	function modalClose() {
		els.modal.classList.remove( 'is-open' );
		els.modal.setAttribute( 'aria-hidden', 'true' );
	}

	if ( els.modalClose ) { els.modalClose.addEventListener( 'click', modalClose ); }
	if ( els.modalCopy ) {
		els.modalCopy.addEventListener( 'click', function () {
			navigator.clipboard.writeText( this.dataset.value ).then( () => {
				const orig = this.textContent;
				this.textContent = cfg.i18n.copied || '✓ Copied!';
				setTimeout( () => { this.textContent = orig; }, 1500 );
			} );
		} );
	}
	els.modal.addEventListener( 'click', e => {
		if ( e.target === els.modal ) { modalClose(); }
	} );

	/* =======================================================================
	   UTILITY
	   ======================================================================= */

	function getType( v ) {
		if ( v === null || v === undefined ) { return 'null'; }
		if ( Array.isArray( v ) )            { return 'array'; }
		if ( typeof v === 'boolean' )        { return 'boolean'; }
		if ( typeof v === 'number' )         { return 'number'; }
		if ( typeof v === 'object' )         { return 'object'; }
		return 'string';
	}

	function formatPrimitive( v, type ) {
		if ( type === 'null' )    { return 'null'; }
		if ( type === 'boolean' ) { return String( v ); }
		if ( type === 'number' )  { return String( v ); }
		const str = String( v );
		return str.length > 80 ? str.substring( 0, 80 ) + '…' : str;
	}

	/**
	 * createElement helper — sets properties/attributes from plain object.
	 *
	 * @param {string} tag
	 * @param {Object} props
	 * @returns {HTMLElement}
	 */
	function ce( tag, props ) {
		const el = document.createElement( tag );
		if ( ! props ) { return el; }
		for ( const [ k, v ] of Object.entries( props ) ) {
			if ( k === 'textContent' || k === 'className' || k === 'src' || k === 'alt' || k === 'title' || k === 'href' || k === 'type' || k === 'tabIndex' || k === 'loading' ) {
				el[ k ] = v;
			} else {
				el.setAttribute( k, v );
			}
		}
		return el;
	}

	/**
	 * Build a FormData object with nonce pre-filled.
	 *
	 * @param {Object} fields
	 * @returns {FormData}
	 */
	function buildFormData( fields ) {
		const fd = new FormData();
		fd.append( 'nonce', cfg.nonce );
		for ( const [ k, v ] of Object.entries( fields ) ) {
			fd.append( k, v );
		}
		return fd;
	}

	function setStatus( msg ) {
		els.statusEl.textContent = msg + ' · ' + ( cfg.i18n.toggle_hint || 'Ctrl+Shift+D' );
	}

	// ── SVG icons (Lucide MIT) — safe hardcoded strings ──────────────────────
	const ICONS = {
		'bug':           '<path d="M12 2a2 2 0 0 1 2 2c0 .74-.4 1.39-1 1.73V7h1a7 7 0 0 1 7 7h1a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-1v1a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-1H2a1 1 0 0 1-1-1v-3a1 1 0 0 1 1-1h1a7 7 0 0 1 7-7h1V5.73c-.6-.34-1-.99-1-1.73a2 2 0 0 1 2-2z"/><path d="M7 14h.01"/><path d="M17 14h.01"/>',
		'x':             '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
		'search':        '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>',
		'copy':          '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
		'external-link': '<path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"/><polyline points="15 3 21 3 21 9"/><line x1="10" y1="14" x2="21" y2="3"/>',
		'image':         '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
		'chevron-right': '<polyline points="9 18 15 12 9 6"/>',
		'chevron-down':  '<polyline points="6 9 12 15 18 9"/>',
		'chevrons-down': '<polyline points="7 13 12 18 17 13"/><polyline points="7 6 12 11 17 6"/>',
		'chevrons-up':   '<polyline points="17 11 12 6 7 11"/><polyline points="17 18 12 13 7 18"/>',
		'filter':        '<polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"/>',
	};

	function svgIcon( name, size, extraClass ) {
		const inner = ICONS[ name ] || '';
		const cls   = extraClass ? ' class="' + extraClass + '"' : '';
		return '<svg' + cls + ' xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
	}

	/* =======================================================================
	   INIT
	   ======================================================================= */

	// If we're already on a product page, preload silently.
	if ( cfg.currentId ) {
		selectProduct( cfg.currentId );
	}

} )( window.wcmdConfig || null );
