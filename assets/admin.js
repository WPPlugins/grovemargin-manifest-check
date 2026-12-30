/* GroveMargin Manifest Check | GPL-2.0-or-later */
( function () {
	'use strict';
	const root = document.getElementById( 'grovemargin-manifest-check' );
	if ( ! root ) return;
	const { __ } = globalThis.wp?.i18n || { __: s => s };
	const engine = globalThis.GroveMarginManifestCheck;
	const demo = root.dataset.demo && globalThis.grovemarginManifestSample;
	const paths = {
		plus: 'M12 5v14M5 12h14',
		file: 'M5 2h9l5 5v15H5zM14 2v6h5M9 12h6m-6 4h5',
		box: 'M3 7l9-5 9 5v10l-9 5-9-5zM3 7l9 5 9-5m-9 5v10M7.5 4.5l9 5',
		download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
		hold: 'M10.3 4a2 2 0 0 1 3.4 0l8 14a2 2 0 0 1-1.7 3H4a2 2 0 0 1-1.7-3zM12 9v5m0 3v.1',
		info: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 11v5m0-9v.1',
		verified: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M7 12l3 3 7-7',
		lock: 'M5 10h14v11H5zM8 10V7a4 4 0 1 1 8 0v3M12 14v3',
		duplicate: 'M8 8h12v13H8zM4 16V3h12',
		qty_conflict: 'M3 8h17l-4-4m5 12H4l4 4',
		missing_postal: 'M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M15 9a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
		missing_line: 'M3 7l9-5 9 5v6M3 7v10l9 5v-10l9-5M3 7l9 5m4 6h6',
		arrow: 'M9 5l7 7-7 7',
	};
	const titles = {
		duplicate: __( 'Duplicate row', 'grovemargin-manifest-check' ), qty_conflict: __( 'Quantity conflict', 'grovemargin-manifest-check' ), missing_postal: __( 'Missing postal code', 'grovemargin-manifest-check' ),
		missing_country: __( 'Missing country', 'grovemargin-manifest-check' ), missing_sku: __( 'Missing SKU', 'grovemargin-manifest-check' ), missing_line: __( 'Missing shipment line', 'grovemargin-manifest-check' ),
		invalid_qty: __( 'Invalid quantity', 'grovemargin-manifest-check' ), zero_qty: __( 'Zero quantity', 'grovemargin-manifest-check' ), missing_key: __( 'Incomplete key', 'grovemargin-manifest-check' ),
		invalid_expected: __( 'Invalid expected line', 'grovemargin-manifest-check' ), repeated_expected: __( 'Repeated expected key', 'grovemargin-manifest-check' ),
		canceled_present: __( 'Canceled line exported', 'grovemargin-manifest-check' ), wrong_qty: __( 'Quantity mismatch', 'grovemargin-manifest-check' ), wrong_sku: __( 'SKU mismatch', 'grovemargin-manifest-check' ),
		sku_conflict: __( 'SKU conflict', 'grovemargin-manifest-check' ), shipping_conflict: __( 'Shipping conflict', 'grovemargin-manifest-check' ), unexpected: __( 'Unexpected shipment line', 'grovemargin-manifest-check' ),
		split: __( 'Split across parcels', 'grovemargin-manifest-check' ),
	};
	const advice = {
		duplicate: __( 'Check for a repeated allocation before sending this parcel.', 'grovemargin-manifest-check' ),
		qty_conflict: __( 'Confirm which quantity the warehouse should pick.', 'grovemargin-manifest-check' ),
		missing_line: __( 'Check the expected parcel against the export cutoff.', 'grovemargin-manifest-check' ),
		missing_key: __( 'Supply a stable order, line and parcel ID.', 'grovemargin-manifest-check' ),
		invalid_expected: __( 'Supply a complete key, SKU and positive expected quantity for active items.', 'grovemargin-manifest-check' ),
		repeated_expected: __( 'Keep one allocation per order, line and parcel in the reference.', 'grovemargin-manifest-check' ),
		canceled_present: __( 'Check why this canceled allocation is still in the export.', 'grovemargin-manifest-check' ),
		split: __( 'Distinct parcels share one order line. All source rows are preserved.', 'grovemargin-manifest-check' ),
		invalid_qty: __( 'Use a positive whole number of up to nine digits without leading zeros.', 'grovemargin-manifest-check' ),
	};
	const errors = {
		header: __( 'Include Order, SKU and Qty in the header. Use commas between fields.', 'grovemargin-manifest-check' ),
		width: __( 'A row has a different column count from the header.', 'grovemargin-manifest-check' ),
		ambiguous: __( 'More than one column maps to the same field. Remove the ambiguous header.', 'grovemargin-manifest-check' ),
		size: __( 'Each CSV must be at most 2 MiB.', 'grovemargin-manifest-check' ), limit: __( 'Each CSV may have up to 5,000 data rows.', 'grovemargin-manifest-check' ),
		columns: __( 'Use no more than 64 columns.', 'grovemargin-manifest-check' ), encoding: __( 'Use UTF-8 text without control characters.', 'grovemargin-manifest-check' ),
		quote: __( 'Check for misplaced or unclosed quotes.', 'grovemargin-manifest-check' ), status: __( 'Use active, canceled or blank for expected status.', 'grovemargin-manifest-check' ),
		empty: __( 'Include a header and at least one data row.', 'grovemargin-manifest-check' ),
		field: __( 'Keep each mapped value within 256 bytes and on one line.', 'grovemargin-manifest-check' ),
		crypto: __( 'Use HTTPS, localhost or the offline preview for SHA-256 support.', 'grovemargin-manifest-check' ),
	};
	const verdict = { hold: __( 'Hold for review', 'grovemargin-manifest-check' ), cannot_verify: __( 'Cannot verify', 'grovemargin-manifest-check' ), verified: __( 'Verified', 'grovemargin-manifest-check' ) };
	const certificate = __( 'Pre-3PL Verification Certificate', 'grovemargin-manifest-check' );
	const summary = __( 'Diff summary', 'grovemargin-manifest-check' );
	const stats = r => [
		[ r.rows, __( 'Export rows', 'grovemargin-manifest-check' ) ], [ r.orders, __( 'Orders', 'grovemargin-manifest-check' ) ],
		[ r.issues.length, __( 'Issues found', 'grovemargin-manifest-check' ) ], [ r.splits.length, __( 'Split lines preserved', 'grovemargin-manifest-check' ) ],
	];
	const reference = f => [
		f.rows.length ? f.rows.join( ', ' ) : '',
		f.expected.length ? __( 'Expected', 'grovemargin-manifest-check' ) + ' ' + f.expected.join( ', ' ) : '',
	].filter( Boolean ).join( ' / ' );
	const facts = f => [
		__( 'Line', 'grovemargin-manifest-check' ) + ' ' + ( f.line || '—' ),
		f.values.join( f.code === 'split' ? ', ' : ' → ' ),
		advice[ f.code ] || __( 'Review the source fields, correct the upstream data and verify again.', 'grovemargin-manifest-check' ),
	].filter( Boolean ).join( ' · ' );
	const scope = r => r.coverage === 'compared'
		? r.matched + ' / ' + r.expected + ' ' + __( 'expected allocations matched', 'grovemargin-manifest-check' ) + ' · ' + r.canceled + ' ' + __( 'canceled', 'grovemargin-manifest-check' )
		: __( 'Cannot verify completeness. Supply stable keys and a valid expected CSV from the same cutoff.', 'grovemargin-manifest-check' );

	// Use text nodes throughout, including for file names, SKUs and source values.
	function el( tag, cls = '', ...children ) {
		const node = document.createElement( tag );
		if ( cls ) node.className = 'gmmc-' + cls;
		node.append( ...children );
		return node;
	}

	function icon( name ) {
		const ns = 'http://www.w3.org/2000/svg';
		const svg = document.createElementNS( ns, 'svg' );
		svg.setAttribute( 'viewBox', '0 0 24 24' );
		svg.setAttribute( 'aria-hidden', 'true' );
		const p = document.createElementNS( ns, 'path' );
		p.setAttribute( 'd', paths[ name ] || paths.info );
		svg.append( p );
		return svg;
	}

	function button( label, action, cls = 'btn', symbol ) {
		const btn = el( 'button', cls, label );
		btn.type = 'button';
		if ( symbol ) btn.prepend( icon( symbol ) );
		btn.onclick = action;
		return btn;
	}

	function save( contents, ext ) {
		const link = el( 'a' );
		link.href = URL.createObjectURL( new Blob( [ contents ], { type: ext === 'txt' ? 'text/plain;charset=utf-8' : 'application/json' } ) );
		link.download = 'grovemargin-manifest-' + report.sha256.slice( 0, 12 ) + '.' + ext;
		link.click();
		setTimeout( () => URL.revokeObjectURL( link.href ), 30000 );
	}

	function download() {
		const r = report;
		const lines = [
			certificate, verdict[ r.status ], scope( r ), '',
			'CSV SHA-256  ' + r.sha256, __( 'Expected SHA-256', 'grovemargin-manifest-check' ) + '  ' + ( r.manifest || '—' ),
			'', ...stats( r ).map( ( [ count, label ] ) => label + '  ' + count ), '', summary,
		];
		for ( const f of [ ...r.issues, ...r.splits ] ) {
			lines.push( '', titles[ f.code ], [ __( 'Order', 'grovemargin-manifest-check' ), f.order, 'SKU', f.sku, __( 'Parcel', 'grovemargin-manifest-check' ), f.parcel ].join( '  ' ),
				__( 'Source rows', 'grovemargin-manifest-check' ) + '  ' + reference( f ), facts( f ) );
		}
		lines.push( '', __( 'Unsigned local report. No rows changed. No live order or carrier checks.', 'grovemargin-manifest-check' ), 'GroveMargin Manifest Check · v1' );
		save( lines.join( '\n' ), 'txt' );
	}

	let report, filename, page = 0, tab = 'issues', generation = 0;
	const content = el( 'div', 'body' );
	const dialog = el( 'dialog', 'dialog',
		el( 'h2', '', __( 'CSV format', 'grovemargin-manifest-check' ) ),
		el( 'p', '', __( 'Choose UTF-8, comma-separated files with a header. Keep IDs stable and use positive whole quantities. Omit names, street addresses and financial fields.', 'grovemargin-manifest-check' ) ),
		el( 'strong', '', __( 'Warehouse export', 'grovemargin-manifest-check' ) ), el( 'pre', '', 'Order,Line,SKU,Qty,Parcel,Postal,Country\n100,1,A,2,P1,10001,US' ),
		el( 'strong', '', __( 'Expected lines (optional)', 'grovemargin-manifest-check' ) ), el( 'pre', '', 'Order,Line,SKU,Qty,Parcel,Status\n100,1,A,2,P1,active' ),
		el( 'p', '', __( 'Use the same cutoff for both files. Each key combines order, line and parcel. Mark exclusions as canceled in the expected file. Single-file checks cannot detect omitted lines.', 'grovemargin-manifest-check' ) ),
		button( __( 'Close', 'grovemargin-manifest-check' ), () => dialog.close(), 'primary' ) );
	dialog.setAttribute( 'aria-label', __( 'CSV format', 'grovemargin-manifest-check' ) );
	const header = el( 'div', 'header', el( 'div', 'heading', el( 'h1', '', __( 'GroveMargin Manifest Check', 'grovemargin-manifest-check' ) ), el( 'span', 'lite', 'Free' ) ),
		el( 'div', 'actions', button( __( 'CSV format', 'grovemargin-manifest-check' ), () => dialog.showModal(), 'link', 'info' ), button( __( 'New verification', 'grovemargin-manifest-check' ), () => start(), 'primary', 'plus' ) ) );
	const footer = el( 'div', 'footer', el( 'span', '', icon( 'lock' ), __( 'Checked in your browser. No uploads or order changes.', 'grovemargin-manifest-check' ) ) );
	const pro = el( 'details', 'pro', el( 'summary', '', __( 'About GroveMargin Pro', 'grovemargin-manifest-check' ) ),
		el( 'p', '', __( 'Optional separate add-on ($149/year) for scheduled pre-cutoff audits, 15 3PL and carrier presets, HS codes, PO Box blocks, high-value insurance holds and SHA-256 diff certificates.', 'grovemargin-manifest-check' ) ) );
	footer.append( pro );
	root.append( header, content, footer, dialog );

	function start( message = '' ) {
		generation++;
		report = null;
		filename = '';
		header.lastChild.lastChild.hidden = true;
		const form = el( 'form', 'panel' );
		const messageBox = el( 'p', 'error', message );
		messageBox.setAttribute( 'role', 'alert' );
		const inputs = [ __( 'Warehouse export CSV', 'grovemargin-manifest-check' ), __( 'Expected lines CSV (optional)', 'grovemargin-manifest-check' ) ].map( ( label, i ) => {
			const input = el( 'input' );
			input.type = 'file';
			input.accept = '.csv,text/csv';
			input.required = ! i;
			return el( 'label', 'input', label, input );
		} );
		const run = button( __( 'Verify export', 'grovemargin-manifest-check' ), null, 'primary', 'verified' );
		run.type = 'submit';
		const controls = el( 'div', 'actions', run );
		if ( demo ) controls.append( button( __( 'Load sample', 'grovemargin-manifest-check' ), loadDemo ) );
		form.append( el( 'h2', '', __( 'Verify a warehouse batch', 'grovemargin-manifest-check' ) ),
			el( 'p', '', __( 'Check a single export for issues. Add expected lines from the same cutoff to detect missing parcels and verify quantities.', 'grovemargin-manifest-check' ) ),
			...inputs, el( 'p', '', __( 'UTF-8 CSV · 2 MiB and 5,000 rows per file · Use operational fields only.', 'grovemargin-manifest-check' ) ), messageBox, controls );
		form.onsubmit = async event => {
			event.preventDefault();
			const id = ++generation;
			run.disabled = true;
			messageBox.textContent = '';
			const files = inputs.map( label => label.lastChild.files[ 0 ] );
			try {
				if ( files.some( f => f && f.size > engine.MAX_BYTES ) ) throw new Error( 'size' );
				const data = await Promise.all( files.map( f => f ? f.arrayBuffer() : null ) );
				show( await engine.verify( ...data ), files[ 0 ].name, id );
			} catch ( error ) {
				messageBox.textContent = errors[ error.message ] || __( 'Could not read this batch. Check the files and try again.', 'grovemargin-manifest-check' );
			} finally {
				run.disabled = false;
			}
		};
		content.replaceChildren( form );
	}

	function show( result, name, id ) {
		if ( id !== generation ) return;
		report = result;
		filename = name;
		tab = 'issues';
		page = 0;
		header.lastChild.lastChild.hidden = false;
		const status = el( 'h2', 'status', icon( report.status ), verdict[ report.status ] );
		status.setAttribute( 'role', 'status' );
		const text = el( 'div', 'lead', el( 'div', 'eyebrow', certificate ), status,
			el( 'div', 'filename', icon( 'file' ), filename ) );
		const card = el( 'section', 'card', el( 'div', 'hero', text, el( 'div', 'art' ),
			button( __( 'Download certificate', 'grovemargin-manifest-check' ), download, 'btn', 'download' ) ),
			el( 'div', 'stats', ...stats( report ).map( ( [ count, label ] ) =>
				el( 'div', 'metric', el( 'strong', '', String( count ) ), el( 'span', '', label ) ) ) ) );
		card.dataset.status = report.status;
		const diff = el( 'section', 'diff' );
		const tabs = el( 'div', 'tabs' );
		const list = el( 'div', 'list' );
		for ( const [ key, label ] of [ [ 'issues', __( 'Issues', 'grovemargin-manifest-check' ) ], [ 'splits', __( 'Preserved splits', 'grovemargin-manifest-check' ) ] ] ) {
			const btn = button( label, () => { tab = key; page = 0; refresh(); }, 'tab' );
			btn.dataset.key = key;
			btn.append( el( 'span', '', String( report[ key ].length ) ) );
			tabs.append( btn );
		}
		diff.append( el( 'div', 'bar', el( 'h2', '', summary ), tabs ), list,
			el( 'div', 'scope', el( 'span', '', icon( 'info' ), scope( report ) ),
				button( __( 'Download JSON', 'grovemargin-manifest-check' ), () => save( JSON.stringify( report, null, 2 ), 'json' ), 'link', 'download' ) ) );
		content.replaceChildren( card, diff );
		function refresh() {
			for ( const btn of tabs.children ) btn.setAttribute( 'aria-pressed', String( btn.dataset.key === tab ) );
			const data = report[ tab ];
			const table = el( 'table' );
			const columns = [ __( 'Finding', 'grovemargin-manifest-check' ), __( 'Order', 'grovemargin-manifest-check' ), 'SKU', __( 'Parcel', 'grovemargin-manifest-check' ), __( 'Source rows', 'grovemargin-manifest-check' ) ];
			const body = el( 'tbody' );
			table.append( el( 'thead', '', el( 'tr', '', ...columns.map( label => el( 'th', '', label ) ) ) ), body );
			for ( const f of data.slice( page * 25, page * 25 + 25 ) ) {
				const detail = el( 'td', 'detail', facts( f ) );
				detail.colSpan = 5;
				const expanded = el( 'tr', '', detail );
				expanded.hidden = true;
				const toggle = button( titles[ f.code ], () => {
					expanded.hidden = ! expanded.hidden;
					toggle.setAttribute( 'aria-expanded', String( ! expanded.hidden ) );
				}, 'finding', f.code === 'split' ? 'box' : f.code );
				toggle.setAttribute( 'aria-expanded', 'false' );
				toggle.append( icon( 'arrow' ) );
				const row = el( 'tr', 'row', el( 'td', '', toggle ) );
				row.dataset.code = f.code;
				const values = [ f.order ? '#' + f.order : '—', f.sku || '—', f.code === 'split' ? f.values.join( ', ' ) : f.parcel || '—', reference( f ) ];
				values.forEach( ( value, i ) => {
					const cell = el( 'td', '', value );
					cell.dataset.label = columns[ i + 1 ];
					row.append( cell );
				} );
				body.append( row, expanded );
			}
			list.replaceChildren( data.length ? table : el( 'p', 'empty', tab === 'issues' ? __( 'No issues found in the supplied rows.', 'grovemargin-manifest-check' ) : __( 'No split lines found.', 'grovemargin-manifest-check' ) ) );
			if ( data.length > 25 ) {
				const nav = el( 'div', 'pager' );
				if ( page ) nav.append( button( __( 'Previous', 'grovemargin-manifest-check' ), () => { page--; refresh(); diff.scrollIntoView(); } ) );
				nav.append( ( page + 1 ) + ' / ' + Math.ceil( data.length / 25 ) );
				if ( ( page + 1 ) * 25 < data.length ) nav.append( button( __( 'Next', 'grovemargin-manifest-check' ), () => { page++; refresh(); diff.scrollIntoView(); } ) );
				list.append( nav );
			}
		}
		refresh();
	}

	async function loadDemo() {
		const id = ++generation;
		try {
			show( await engine.verify( demo.csv, demo.manifest ), demo.name, id );
		} catch ( error ) {
			if ( id === generation ) start( errors[ error.message ] || __( 'Sample unavailable.', 'grovemargin-manifest-check' ) );
		}
	}
	if ( demo && root.dataset.demo === 'true' ) loadDemo();
	else start();
}() );
