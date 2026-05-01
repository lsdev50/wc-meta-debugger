/**
 * WC Meta Debugger - Panel Script
 * Version: 1.1.0
 * License: GPL-2.0-or-later
 */

( function ( cfg ) {
	'use strict';

	if ( ! cfg ) {
		return;
	}

	const uiIds = [ 'wcmd-toggle', 'wcmd-overlay', 'wcmd-panel', 'wcmd-modal' ];
	const supportsShadow = !! ( document.body && HTMLElement.prototype.attachShadow );
	const host = document.createElement( 'div' );
	host.id = 'wcmd-host';
	let root = document;

	if ( supportsShadow ) {
		document.body.appendChild( host );
		const shadow = host.attachShadow( { mode: 'open' } );
		if ( cfg.cssUrl ) {
			const cssLink = document.createElement( 'link' );
			cssLink.rel = 'stylesheet';
			cssLink.href = cfg.cssUrl;
			shadow.appendChild( cssLink );
		}
		uiIds.forEach( id => {
			const node = document.getElementById( id );
			if ( node ) {
				shadow.appendChild( node );
			}
		} );
		root = shadow;
	}

	const state = {
		productId: 0,
		mode: 'all',
		metaStore: {},
		acfGroups: {},
		searchTimer: null,
		activeIdx: -1,
		isLoading: false,
		requestId: 0,
		layout: 'right',
		viewMode: 'raw',
		filterComplex: false,
		filterEmpty: false,
		selectedPath: '',
		selectedValue: null,
		selectedType: 'null',
		selectedLabel: '',
		selectedToggle: null,
		selectedBranch: null,
		selectedEl: null,
	};

	const qs = ( sel, ctx ) => ( ctx || root ).querySelector( sel );
	const qsa = ( sel, ctx ) => Array.from( ( ctx || root ).querySelectorAll( sel ) );
	const $id = id => ( root.querySelector ? root.querySelector( '#' + id ) : document.getElementById( id ) );

	const els = {
		toggle: $id( 'wcmd-toggle' ),
		panel: $id( 'wcmd-panel' ),
		overlay: $id( 'wcmd-overlay' ),
		close: qs( '.wcmd-close', $id( 'wcmd-panel' ) ),
		search: $id( 'wcmd-search' ),
		searchClear: $id( 'wcmd-search-clear' ),
		results: $id( 'wcmd-search-results' ),
		tabs: qsa( '.wcmd-tab' ),
		editLink: $id( 'wcmd-edit-link' ),
		productCard: $id( 'wcmd-product-card' ),
		metaFilter: $id( 'wcmd-meta-filter' ),
		content: $id( 'wcmd-content' ),
		statusEl: $id( 'wcmd-status' ),
		expandAll: $id( 'wcmd-expand-all' ),
		collapseAll: $id( 'wcmd-collapse-all' ),
		dockRight: $id( 'wcmd-dock-right' ),
		dockBottom: $id( 'wcmd-dock-bottom' ),
		workspace: $id( 'wcmd-workspace' ),
		inspector: $id( 'wcmd-inspector' ),
		inspectorMeta: $id( 'wcmd-node-meta' ),
		inspectorPreview: $id( 'wcmd-node-preview' ),
		viewButtons: qsa( '.wcmd-segment', $id( 'wcmd-inspector' ) ),
		modal: $id( 'wcmd-modal' ),
		modalClose: qs( '.wcmd-modal-close', $id( 'wcmd-modal' ) ),
		modalTitle: $id( 'wcmd-modal-title' ),
		modalValue: $id( 'wcmd-modal-value' ),
		modalCopy: $id( 'wcmd-modal-copy' ),
	};

	if ( ! els.panel || ! els.content || ! els.toggle ) {
		return;
	}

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

	if ( els.close ) {
		els.close.addEventListener( 'click', panelClose );
	}

	if ( els.overlay ) {
		els.overlay.addEventListener( 'click', panelClose );
	}

	document.addEventListener( 'keydown', function ( e ) {
		const isMac = /Mac/.test( navigator.platform );
		const mod = isMac ? e.metaKey : e.ctrlKey;

		if ( mod && e.shiftKey && e.key === 'D' ) {
			e.preventDefault();
			els.panel.classList.contains( 'is-open' ) ? panelClose() : panelOpen();
		}

		if ( e.key === 'Escape' ) {
			if ( els.modal && els.modal.classList.contains( 'is-open' ) ) {
				modalClose();
				return;
			}
			if ( els.panel.classList.contains( 'is-open' ) ) {
				panelClose();
			}
		}
	} );

	els.search.addEventListener( 'input', function () {
		const query = this.value.trim();
		els.searchClear.hidden = ! query;
		clearTimeout( state.searchTimer );
		if ( query.length < 1 ) {
			hideDropdown();
			return;
		}
		state.searchTimer = setTimeout( () => fetchProducts( query ), 240 );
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
		if ( supportsShadow ) {
			if ( ! host.contains( e.target ) ) {
				hideDropdown();
			}
			return;
		}

		if ( ! e.target.closest( '.wcmd-search-section' ) ) {
			hideDropdown();
		}
	} );

	function highlightResult( items ) {
		items.forEach( ( item, idx ) => {
			item.classList.toggle( 'is-highlighted', idx === state.activeIdx );
			item.setAttribute( 'aria-selected', idx === state.activeIdx ? 'true' : 'false' );
		} );
	}

	async function fetchProducts( query ) {
		const fd = buildFormData( { action: 'wcmd_search', search: query } );
		try {
			const res = await fetch( cfg.ajaxUrl, { method: 'POST', body: fd } );
			const json = await res.json();
			renderDropdown( json.success ? json.data : [] );
		} catch ( err ) {
			void err;
			renderDropdown( [] );
		}
	}

	function renderDropdown( products ) {
		state.activeIdx = -1;
		els.results.innerHTML = '';
		els.search.setAttribute( 'aria-expanded', 'true' );
		els.results.hidden = false;

		if ( ! products.length ) {
			els.results.appendChild( ce( 'div', { className: 'wcmd-no-results', textContent: cfg.i18n.no_products || 'No products found' } ) );
			return;
		}

		products.forEach( product => {
			const item = ce( 'div', {
				className: 'wcmd-result-item',
				role: 'option',
				'aria-selected': 'false',
			} );

			const body = ce( 'div', { className: 'wcmd-result-body' } );
			body.append(
				ce( 'div', { className: 'wcmd-result-title', textContent: product.title } ),
				ce( 'div', {
					className: 'wcmd-result-meta',
					textContent: '#' + product.id + ( product.sku ? ' | SKU: ' + product.sku : '' ) + ( product.status !== 'publish' ? ' | ' + product.status : '' ),
				} )
			);

			const badge = ce( 'span', {
				className: 'wcmd-result-badge ' + ( product.type || '' ),
				textContent: product.type || 'product',
			} );

			item.append( body, badge );
			item.addEventListener( 'click', () => {
				selectProduct( product.id );
				els.search.value = product.title + ' (#' + product.id + ')' + ( product.sku ? ' SKU: ' + product.sku : '' );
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

	async function loadFirstProduct() {
		const fd = buildFormData( { action: 'wcmd_search', search: '' } );
		try {
			const res = await fetch( cfg.ajaxUrl, { method: 'POST', body: fd } );
			const json = await res.json();
			if ( json.success && json.data.length ) {
				selectProduct( json.data[ 0 ].id );
			} else {
				setStatus( cfg.i18n.no_products || 'No products found' );
			}
		} catch ( err ) {
			void err;
			setStatus( cfg.i18n.error_load || 'Error loading meta' );
		}
	}

	function selectProduct( id ) {
		state.productId = id;
		els.editLink.href = cfg.adminUrl + 'post.php?post=' + id + '&action=edit';
		els.metaFilter.value = '';
		state.filterComplex = false;
		state.filterEmpty = false;
		loadMeta();
	}

	els.tabs.forEach( tab => {
		tab.addEventListener( 'click', function () {
			els.tabs.forEach( btn => {
				btn.classList.remove( 'active' );
				btn.setAttribute( 'aria-selected', 'false' );
			} );
			this.classList.add( 'active' );
			this.setAttribute( 'aria-selected', 'true' );
			state.mode = this.dataset.mode;
			if ( state.productId ) {
				loadMeta();
			}
		} );
	} );

	async function loadMeta() {
		const requestId = ++state.requestId;
		state.isLoading = true;
		state.selectedPath = '';
		state.selectedValue = null;
		state.selectedType = 'null';
		state.selectedLabel = '';
		state.selectedToggle = null;
		state.selectedBranch = null;
		clearSelectedNode();
		renderInspectorEmpty();

		els.productCard.hidden = true;
		els.content.innerHTML = buildSkeletonHTML();

		const fd = buildFormData( {
			action: 'wcmd_fetch',
			product_id: state.productId,
			mode: state.mode,
		} );

		try {
			const res = await fetch( cfg.ajaxUrl, { method: 'POST', body: fd } );
			const json = await res.json();

			if ( requestId !== state.requestId ) {
				return;
			}

			if ( ! json.success ) {
				throw new Error( json.data || 'Request failed' );
			}

			const data = json.data || {};
			state.metaStore = data.meta || {};
			state.acfGroups = data.acf_groups || {};

			renderProductCard( data.product || {} );
			renderMeta( state.metaStore );
			setStatus( ( data.product && data.product.name ? data.product.name : 'Ready' ) + ' | ' + ( data.total || 0 ) + ' keys' );
		} catch ( err ) {
			if ( requestId !== state.requestId ) {
				return;
			}
			els.content.innerHTML = '';
			els.content.appendChild( ce( 'div', {
				className: 'wcmd-error',
				textContent: 'Warning: ' + ( err && err.message ? err.message : 'Unknown error' ),
			} ) );
			setStatus( cfg.i18n.error_load || 'Error loading meta' );
		} finally {
			if ( requestId === state.requestId ) {
				state.isLoading = false;
			}
		}
	}

	function buildSkeletonHTML() {
		return [
			'<div class="wcmd-skeleton wcmd-skel--card"></div>',
			'<div class="wcmd-skeleton wcmd-skel--cat"></div>',
			'<div class="wcmd-skeleton wcmd-skel--item" style="width:82%"></div>',
			'<div class="wcmd-skeleton wcmd-skel--item" style="width:67%"></div>',
			'<div class="wcmd-skeleton wcmd-skel--item" style="width:90%"></div>'
		].join( '' );
	}

	function renderProductCard( product ) {
		els.productCard.innerHTML = '';

		if ( product.thumb ) {
			els.productCard.appendChild( ce( 'img', {
				className: 'wcmd-card-thumb',
				src: product.thumb,
				alt: '',
				loading: 'lazy',
			} ) );
		} else {
			const placeholder = ce( 'div', { className: 'wcmd-card-thumb-placeholder' } );
			placeholder.innerHTML = svgIcon( 'image', 18 );
			els.productCard.appendChild( placeholder );
		}

		const body = ce( 'div', { className: 'wcmd-card-body' } );
		body.append(
			ce( 'div', { className: 'wcmd-card-name', textContent: product.name || '' } ),
			buildCardSub( product )
		);
		els.productCard.appendChild( body );

		const priceEl = ce( 'div', { className: 'wcmd-card-price' } );
		priceEl.innerHTML = product.price_html || '-';
		els.productCard.appendChild( priceEl );

		els.productCard.hidden = false;
	}

	function buildCardSub( product ) {
		const sub = ce( 'div', { className: 'wcmd-card-sub' } );
		sub.append(
			ce( 'span', { className: 'wcmd-stock-dot ' + ( product.stock || 'instock' ) } ),
			ce( 'span', {
				textContent: 'ID ' + ( product.id || '' ) + ' | ' + ( product.type || '' ) + ( product.sku ? ' | ' + product.sku : '' ),
			} )
		);
		return sub;
	}

	function renderMeta( meta ) {
		els.content.innerHTML = '';
		const keys = Object.keys( meta );

		if ( ! keys.length ) {
			const empty = ce( 'div', { className: 'wcmd-empty' } );
			empty.innerHTML = '<span class="wcmd-empty__icon">0</span><p class="wcmd-empty__title">No metadata</p><p>' + ( cfg.i18n.no_meta || 'No metadata for this mode.' ) + '</p>';
			els.content.appendChild( empty );
			renderInspectorEmpty();
			return;
		}

		const categories = categoriseKeys( keys );
		Object.keys( categories ).forEach( key => {
			if ( categories[ key ].keys.length ) {
				els.content.appendChild( buildCategoryEl( categories[ key ] ) );
			}
		} );

		applyMetaFilters();
	}

	function categoriseKeys( keys ) {
		const categories = {
			woocommerce: { label: 'WooCommerce', abbr: 'WOO', mod: 'woo', keys: [] },
			acf: { label: 'ACF Fields', abbr: 'ACF', mod: 'acf', keys: [] },
			postmeta: { label: 'Post Meta', abbr: 'PM', mod: 'postmeta', keys: [] },
			other: { label: 'Other', abbr: 'ETC', mod: 'other', keys: [] },
		};

		const acfFieldNames = new Set( Object.keys( state.acfGroups ) );

		keys.forEach( key => {
			if ( acfFieldNames.has( key ) ) {
				categories.acf.keys.push( key );
			} else if ( key.startsWith( '_' ) ) {
				categories.woocommerce.keys.push( key );
			} else if ( /^[a-z][a-z0-9_]*$/i.test( key ) ) {
				categories.postmeta.keys.push( key );
			} else {
				categories.other.keys.push( key );
			}
		} );

		return categories;
	}

	function buildCategoryEl( category ) {
		const section = ce( 'section', { className: 'wcmd-category' } );
		const header = ce( 'div', {
			className: 'wcmd-cat-header',
			role: 'button',
			tabIndex: '0',
			'aria-expanded': 'true',
		} );

		const chevron = ce( 'span', { className: 'wcmd-cat-chevron' } );
		chevron.innerHTML = svgIcon( 'chevron-down', 14 );
		header.append(
			ce( 'div', { className: 'wcmd-cat-icon wcmd-cat-icon--' + category.mod, textContent: category.abbr } ),
			ce( 'span', { className: 'wcmd-cat-label', textContent: category.label } ),
			ce( 'span', { className: 'wcmd-cat-count', textContent: String( category.keys.length ) } ),
			chevron
		);

		const body = ce( 'div', { className: 'wcmd-cat-body wcmd-meta-list' } );
		category.keys.forEach( key => {
			body.appendChild( buildMetaRow( key, state.metaStore[ key ] ) );
		} );

		const toggle = () => {
			const collapsed = section.classList.toggle( 'is-collapsed' );
			header.setAttribute( 'aria-expanded', collapsed ? 'false' : 'true' );
		};
		header.addEventListener( 'click', toggle );
		header.addEventListener( 'keydown', e => {
			if ( e.key === 'Enter' || e.key === ' ' ) {
				e.preventDefault();
				toggle();
			}
		} );

		section.append( header, body );
		return section;
	}

	function buildMetaRow( key, value ) {
		const type = getType( value );
		const path = key;
		const row = ce( 'div', {
			className: 'wcmd-meta-row',
			'data-key': key,
			'data-path': path,
			'data-type': type,
			'data-search': buildSearchText( path, value ),
			'data-empty': isEmptyValue( value ) ? 'true' : 'false',
			'data-complex': isComplexValue( value ) ? 'true' : 'false',
		} );

		const keyCol = ce( 'button', { className: 'wcmd-meta-key-col', type: 'button' } );
		keyCol.append(
			ce( 'span', { className: 'wcmd-meta-key', textContent: key } ),
			ce( 'span', { className: 'wcmd-type-pill wcmd-type-pill--' + type, textContent: type } )
		);

		const valCol = ce( 'div', { className: 'wcmd-meta-val-col' } );
		const preview = ce( 'button', {
			className: 'wcmd-meta-val-preview wcmd-val--' + type,
			type: 'button',
			textContent: summarizeValue( value, type ),
			title: 'Inspect value',
		} );
		valCol.appendChild( preview );

		let branchWrap = null;
		let branchToggle = null;

		if ( isComplexValue( value ) ) {
			const branch = buildTreeToggle( key, value, path, false );
			branchWrap = branch.wrapper;
			branchToggle = branch.toggle;
			valCol.appendChild( branch.wrapper );
		}

		const actions = ce( 'div', { className: 'wcmd-meta-actions' } );
		actions.appendChild( buildCopyBtn( serializeValueForCopy( value ) ) );
		actions.appendChild( buildMiniActionBtn( 'Path', () => copyText( path, els.copyPath ) ) );

		const select = () => selectNode( path, value, key, branchToggle, branchWrap, row );
		row.addEventListener( 'click', e => {
			if ( e.target.closest( '.wcmd-tree-toggle' ) || e.target.closest( '.wcmd-copy-btn' ) ) {
				return;
			}
			select();
		} );
		keyCol.addEventListener( 'click', select );
		preview.addEventListener( 'click', select );

		row.append( keyCol, valCol, actions );
		return row;
	}

	function buildTreeToggle( key, value, path, isSub ) {
		const wrapper = ce( 'div', {
			className: 'wcmd-tree-branch' + ( isSub ? ' wcmd-tree-branch--sub' : '' ),
			'data-path': path,
		} );
		const toggle = ce( 'button', {
			className: 'wcmd-tree-toggle' + ( isSub ? ' wcmd-tree-toggle--sub' : '' ),
			type: 'button',
			'aria-expanded': 'false',
			'aria-label': 'Expand ' + key,
		} );
		toggle.innerHTML = svgIcon( 'chevron-right', 11, 'wcmd-chevron' ) + '<span>' + summarizeComplexValue( value ) + '</span>';

		const body = ce( 'div', { className: 'wcmd-tree-body' } );
		let built = false;

		toggle.addEventListener( 'click', e => {
			e.stopPropagation();
			const isOpen = body.classList.toggle( 'is-open' );
			toggle.classList.toggle( 'is-open', isOpen );
			toggle.setAttribute( 'aria-expanded', isOpen ? 'true' : 'false' );
			if ( isOpen && ! built ) {
				body.appendChild( buildTree( value, 0, path ) );
				built = true;
			}
		} );

		wrapper.append( toggle, body );
		return { wrapper, toggle, body };
	}

	function buildTree( value, depth, basePath ) {
		const root = ce( 'div', { className: 'wcmd-tree-root' } );
		const isArr = Array.isArray( value );
		const entries = isArr
			? value.slice( 0, 100 ).map( ( entry, idx ) => [ idx, entry ] )
			: Object.entries( value ).slice( 0, 100 );

		entries.forEach( ( [ rawKey, childValue ] ) => {
			const key = String( rawKey );
			const path = isArr ? basePath + '[' + key + ']' : basePath + '.' + key;
			const type = getType( childValue );
			const node = ce( 'div', {
				className: 'wcmd-tree-node',
				'data-path': path,
				'data-search': buildSearchText( path, childValue ),
				'data-type': type,
				'data-empty': isEmptyValue( childValue ) ? 'true' : 'false',
				'data-complex': isComplexValue( childValue ) ? 'true' : 'false',
			} );
			const row = ce( 'div', { className: 'wcmd-tree-row' } );
			const keyBtn = ce( 'button', {
				className: 'wcmd-tree-key-btn',
				type: 'button',
				textContent: isArr ? '[' + key + ']' : key,
			} );
			const typePill = ce( 'span', { className: 'wcmd-type-pill wcmd-type-pill--' + type, textContent: type } );
			row.append( keyBtn, typePill );

			let branchWrap = null;
			let branchToggle = null;

			if ( isComplexValue( childValue ) && depth < 8 ) {
				const branch = buildTreeToggle( key, childValue, path, true );
				branchWrap = branch.wrapper;
				branchToggle = branch.toggle;
				row.appendChild( branch.wrapper );
			} else if ( isComplexValue( childValue ) ) {
				row.appendChild( ce( 'span', {
					className: 'wcmd-tree-val wcmd-val--null',
					textContent: cfg.i18n.max_depth || '[max depth]',
				} ) );
			} else {
				row.appendChild( ce( 'button', {
					className: 'wcmd-tree-val wcmd-tree-val-btn wcmd-val--' + type,
					type: 'button',
					textContent: summarizeValue( childValue, type ),
				} ) );
			}

			const select = () => selectNode( path, childValue, key, branchToggle, branchWrap, node );
			row.addEventListener( 'click', e => {
				if ( e.target.closest( '.wcmd-tree-toggle' ) ) {
					return;
				}
				select();
			} );
			keyBtn.addEventListener( 'click', select );

			node.appendChild( row );
			root.appendChild( node );
		} );

		return root;
	}

	function selectNode( path, value, label, toggleEl, branchEl, sourceEl ) {
		state.selectedPath = path;
		state.selectedValue = value;
		state.selectedType = getType( value );
		state.selectedLabel = label;
		state.selectedToggle = toggleEl || null;
		state.selectedBranch = branchEl || null;
		clearSelectedNode();
		if ( els.inspector ) {
			els.inspector.hidden = false;
		}
		if ( sourceEl ) {
			state.selectedEl = sourceEl;
			sourceEl.classList.add( 'is-selected' );
		}
		renderInspector();
	}

	function clearSelectedNode() {
		if ( state.selectedEl ) {
			state.selectedEl.classList.remove( 'is-selected' );
		}
		state.selectedEl = null;
	}

	function renderInspectorEmpty() {
		if ( els.inspector ) {
			els.inspector.hidden = true;
		}
		els.inspectorMeta.innerHTML = '';
		els.inspectorPreview.innerHTML = '';
	}

	function renderInspector() {
		if ( ! state.selectedPath ) {
			renderInspectorEmpty();
			return;
		}

		els.inspectorMeta.innerHTML = '';

		const meta = ce( 'div', { className: 'wcmd-node-meta-grid' } );
		meta.append(
			buildMetaStat( 'Path', state.selectedPath ),
			buildMetaStat( 'Type', state.selectedType ),
			buildMetaStat( 'Size', getValueSizeLabel( state.selectedValue ) )
		);
		els.inspectorMeta.appendChild( meta );

		renderInspectorPreview();
		updateViewButtons();
	}

	function buildMetaStat( label, value ) {
		const stat = ce( 'div', { className: 'wcmd-node-stat' } );
		stat.append(
			ce( 'span', { className: 'wcmd-node-stat-label', textContent: label } ),
			ce( 'code', { className: 'wcmd-node-stat-value', textContent: value } )
		);
		return stat;
	}

	function renderInspectorPreview() {
		els.inspectorPreview.innerHTML = '';

		const previewWrap = ce( 'div', { className: 'wcmd-preview-shell' } );
		const header = ce( 'div', { className: 'wcmd-preview-header' } );
		header.append(
			ce( 'strong', { textContent: state.selectedLabel || state.selectedPath } ),
			ce( 'span', { className: 'wcmd-preview-sub', textContent: describeViewMode() } )
		);
		previewWrap.appendChild( header );

		if ( state.viewMode === 'rendered' ) {
			previewWrap.appendChild( buildRenderedPreview() );
		} else if ( state.viewMode === 'json' ) {
			previewWrap.appendChild( buildCodeBlock( stringifyForDisplay( state.selectedValue ) ) );
		} else {
			previewWrap.appendChild( buildRawPreview() );
		}

		els.inspectorPreview.appendChild( previewWrap );
	}

	function buildRenderedPreview() {
		if ( ! isHtmlString( state.selectedValue ) ) {
			return ce( 'div', {
				className: 'wcmd-preview-empty',
				textContent: 'Rendered mode is available for HTML-like string values only.',
			} );
		}

		const frame = ce( 'iframe', {
			className: 'wcmd-preview-frame',
			title: 'Rendered HTML preview',
			sandbox: '',
		} );
		frame.srcdoc = String( state.selectedValue );
		return frame;
	}

	function buildRawPreview() {
		if ( isPrimitive( state.selectedValue ) ) {
			return buildCodeBlock( String( state.selectedValue ) );
		}
		return buildCodeBlock( stringifyForDisplay( state.selectedValue ) );
	}

	function buildCodeBlock( text ) {
		const pre = ce( 'pre', { className: 'wcmd-preview-code' } );
		pre.textContent = text;
		return pre;
	}

	function describeViewMode() {
		if ( state.viewMode === 'rendered' ) {
			return 'Rendered preview';
		}
		if ( state.viewMode === 'json' ) {
			return 'Formatted JSON';
		}
		return 'Raw value';
	}

	els.metaFilter.addEventListener( 'input', applyMetaFilters );

	function applyMetaFilters() {
		const query = els.metaFilter.value.trim().toLowerCase();

		qsa( '.wcmd-meta-row', els.content ).forEach( row => {
			const searchText = ( row.dataset.search || '' ).toLowerCase();
			const matchesQuery = ! query || searchText.includes( query );
			const show = matchesQuery;
			row.classList.toggle( 'wcmd-meta-row--hidden', ! show );
		} );

		qsa( '.wcmd-category', els.content ).forEach( category => {
			const visible = qsa( '.wcmd-meta-row', category ).some( row => ! row.classList.contains( 'wcmd-meta-row--hidden' ) );
			category.style.display = visible ? '' : 'none';
		} );
	}

	els.expandAll.addEventListener( 'click', () => {
		qsa( '.wcmd-category', els.content ).forEach( category => {
			category.classList.remove( 'is-collapsed' );
			const header = qs( '.wcmd-cat-header', category );
			if ( header ) {
				header.setAttribute( 'aria-expanded', 'true' );
			}
		} );
		openAllBranchToggles( els.content );
	} );

	els.collapseAll.addEventListener( 'click', () => {
		qsa( '.wcmd-category', els.content ).forEach( category => {
			category.classList.add( 'is-collapsed' );
			const header = qs( '.wcmd-cat-header', category );
			if ( header ) {
				header.setAttribute( 'aria-expanded', 'false' );
			}
		} );
		closeAllBranchToggles( els.content );
	} );

	function buildCopyBtn( text ) {
		const btn = ce( 'button', {
			className: 'wcmd-copy-btn',
			type: 'button',
			title: 'Copy value',
			'data-value': text,
		} );
		btn.innerHTML = svgIcon( 'copy', 10 ) + ' ' + ( cfg.i18n.copy || 'Copy' );
		btn.addEventListener( 'click', e => {
			e.stopPropagation();
			copyText( btn.dataset.value || '', btn );
		} );
		return btn;
	}

	function buildMiniActionBtn( label, onClick ) {
		const btn = ce( 'button', {
			className: 'wcmd-copy-btn wcmd-copy-btn--mini',
			type: 'button',
			textContent: label,
		} );
		btn.addEventListener( 'click', e => {
			e.stopPropagation();
			onClick();
		} );
		return btn;
	}

	function copyText( value, button ) {
		navigator.clipboard.writeText( value ).then( () => {
			if ( button ) {
				flashButton( button, cfg.i18n.copied || 'Copied' );
			}
		} );
	}

	function flashButton( button, text ) {
		if ( button.classList.contains( 'wcmd-xs-btn--icon' ) ) {
			button.classList.add( 'is-copied' );
			button.setAttribute( 'data-flash', text );
			setTimeout( () => {
				button.classList.remove( 'is-copied' );
				button.removeAttribute( 'data-flash' );
			}, 1400 );
			return;
		}

		const originalHtml = button.innerHTML;
		const originalText = button.textContent;
		button.textContent = text;
		button.classList.add( 'is-copied' );
		setTimeout( () => {
			if ( originalHtml ) {
				button.innerHTML = originalHtml;
			} else {
				button.textContent = originalText;
			}
			button.classList.remove( 'is-copied' );
		}, 1400 );
	}

	els.viewButtons.forEach( button => {
		button.addEventListener( 'click', function () {
			state.viewMode = this.dataset.view;
			renderInspector();
		} );
	} );

	function updateViewButtons() {
		els.viewButtons.forEach( button => {
			const active = button.dataset.view === state.viewMode;
			button.classList.toggle( 'is-active', active );
			button.setAttribute( 'aria-selected', active ? 'true' : 'false' );
			if ( button.dataset.view === 'rendered' ) {
				button.disabled = ! isHtmlString( state.selectedValue );
			}
		} );
	}

	function openAllBranchToggles( ctx ) {
		let changed = true;
		while ( changed ) {
			changed = false;
			qsa( '.wcmd-tree-toggle', ctx ).forEach( toggle => {
				const body = toggle.nextElementSibling;
				if ( body && ! body.classList.contains( 'is-open' ) ) {
					toggle.click();
					changed = true;
				}
			} );
		}
	}

	function closeAllBranchToggles( ctx ) {
		qsa( '.wcmd-tree-toggle.is-open', ctx ).forEach( toggle => {
			const body = toggle.nextElementSibling;
			if ( body && body.classList.contains( 'is-open' ) ) {
				toggle.click();
			}
		} );
	}

	els.dockRight.addEventListener( 'click', () => applyLayout( 'right' ) );
	els.dockBottom.addEventListener( 'click', () => applyLayout( 'bottom' ) );

	function applyLayout( layout ) {
		state.layout = layout;
		els.panel.classList.toggle( 'is-bottom', layout === 'bottom' );
		els.panel.classList.toggle( 'is-right', layout === 'right' );
		els.dockRight.classList.toggle( 'is-active', layout === 'right' );
		els.dockBottom.classList.toggle( 'is-active', layout === 'bottom' );
		els.dockRight.setAttribute( 'aria-selected', layout === 'right' ? 'true' : 'false' );
		els.dockBottom.setAttribute( 'aria-selected', layout === 'bottom' ? 'true' : 'false' );
	}

	function modalOpen( key, value ) {
		if ( ! els.modal ) {
			return;
		}
		els.modalTitle.textContent = key;
		els.modalValue.textContent = stringifyForDisplay( value );
		els.modalCopy.dataset.value = stringifyForDisplay( value );
		els.modal.classList.add( 'is-open' );
		els.modal.setAttribute( 'aria-hidden', 'false' );
		if ( els.modalClose ) {
			els.modalClose.focus();
		}
	}

	function modalClose() {
		if ( ! els.modal ) {
			return;
		}
		els.modal.classList.remove( 'is-open' );
		els.modal.setAttribute( 'aria-hidden', 'true' );
	}

	if ( els.modalClose ) {
		els.modalClose.addEventListener( 'click', modalClose );
	}
	if ( els.modalCopy ) {
		els.modalCopy.addEventListener( 'click', function () {
			copyText( this.dataset.value || '', this );
		} );
	}
	if ( els.modal ) {
		els.modal.addEventListener( 'click', e => {
			if ( e.target === els.modal ) {
				modalClose();
			}
		} );
	}

	function getType( value ) {
		if ( value === null || value === undefined ) {
			return 'null';
		}
		if ( Array.isArray( value ) ) {
			return 'array';
		}
		if ( typeof value === 'boolean' ) {
			return 'boolean';
		}
		if ( typeof value === 'number' ) {
			return 'number';
		}
		if ( typeof value === 'object' ) {
			return 'object';
		}
		return 'string';
	}

	function buildSearchText( path, value ) {
		return path + ' ' + serializeValueForCopy( value );
	}

	function summarizeValue( value, type ) {
		if ( isComplexValue( value ) ) {
			return summarizeComplexValue( value );
		}
		if ( type === 'null' ) {
			return 'null';
		}
		if ( type === 'boolean' || type === 'number' ) {
			return String( value );
		}
		const str = String( value );
		return str.length > 96 ? str.slice( 0, 96 ) + '...' : str;
	}

	function summarizeComplexValue( value ) {
		if ( Array.isArray( value ) ) {
			return '[' + value.length + ' items]';
		}
		return '{' + Object.keys( value || {} ).length + ' keys}';
	}

	function stringifyForDisplay( value ) {
		if ( typeof value === 'string' ) {
			return value;
		}
		try {
			return JSON.stringify( value, null, 2 );
		} catch ( err ) {
			void err;
			return String( value );
		}
	}

	function serializeValueForCopy( value ) {
		if ( typeof value === 'string' ) {
			return value;
		}
		return stringifyForDisplay( value );
	}

	function getValueSizeLabel( value ) {
		if ( Array.isArray( value ) ) {
			return value.length + ' items';
		}
		if ( value && typeof value === 'object' ) {
			return Object.keys( value ).length + ' keys';
		}
		if ( typeof value === 'string' ) {
			return value.length + ' chars';
		}
		return '1 value';
	}

	function isHtmlString( value ) {
		return typeof value === 'string' && /<([a-z][^\/\0>\x20\t\r\n\f]*)[\s\S]*>/i.test( value );
	}

	function isPrimitive( value ) {
		return value === null || [ 'string', 'number', 'boolean', 'undefined' ].includes( typeof value );
	}

	function isComplexValue( value ) {
		return Array.isArray( value ) || ( !! value && typeof value === 'object' );
	}

	function isEmptyValue( value ) {
		if ( value === null || value === undefined || value === '' ) {
			return true;
		}
		if ( Array.isArray( value ) ) {
			return value.length === 0;
		}
		if ( typeof value === 'object' ) {
			return Object.keys( value ).length === 0;
		}
		return false;
	}

	function ce( tag, props ) {
		const el = document.createElement( tag );
		if ( ! props ) {
			return el;
		}
		Object.entries( props ).forEach( ( [ key, value ] ) => {
			if ( [ 'textContent', 'className', 'src', 'alt', 'title', 'href', 'type', 'tabIndex', 'loading', 'sandbox' ].includes( key ) ) {
				el[ key ] = value;
			} else {
				el.setAttribute( key, value );
			}
		} );
		return el;
	}

	function buildFormData( fields ) {
		const fd = new FormData();
		fd.append( 'nonce', cfg.nonce );
		Object.entries( fields ).forEach( ( [ key, value ] ) => {
			fd.append( key, value );
		} );
		return fd;
	}

	function setStatus( message ) {
		els.statusEl.textContent = message + ' | ' + ( cfg.i18n.toggle_hint || 'Ctrl+Shift+D' );
	}

	function cssEscape( value ) {
		if ( window.CSS && typeof window.CSS.escape === 'function' ) {
			return window.CSS.escape( value );
		}
		return value.replace( /"/g, '\\"' );
	}

	const ICONS = {
		search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.35-4.35"/>',
		copy: '<rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
		image: '<rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/>',
		'chevron-right': '<polyline points="9 18 15 12 9 6"/>',
		'chevron-down': '<polyline points="6 9 12 15 18 9"/>'
	};

	function svgIcon( name, size, extraClass ) {
		const inner = ICONS[ name ] || '';
		const cls = extraClass ? ' class="' + extraClass + '"' : '';
		return '<svg' + cls + ' xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + inner + '</svg>';
	}

	applyLayout( 'right' );
	renderInspectorEmpty();

	if ( cfg.currentId ) {
		selectProduct( cfg.currentId );
	}

	window.wcmdModalOpen = modalOpen;
} )( window.wcmdConfig || null );
