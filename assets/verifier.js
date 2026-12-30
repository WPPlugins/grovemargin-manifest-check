/* GroveMargin Manifest Check | GPL-2.0-or-later */
( function () {
	'use strict';

	const MAX_BYTES = 2097152;
	const encoder = new TextEncoder();
	const columns = {
		order: [ 'order', 'orderid', 'ordernumber' ],
		line: [ 'line', 'lineid', 'lineitemid', 'orderitemid' ],
		sku: [ 'sku', 'itemsku', 'productsku' ],
		qty: [ 'qty', 'quantity' ],
		parcel: [ 'parcel', 'parcelid', 'package', 'packageid' ],
		postal: [ 'postal', 'postcode', 'postalcode', 'zip', 'shippingpostcode', 'shippingpostalcode', 'shippingzip' ],
		country: [ 'country', 'countrycode', 'shippingcountry', 'shippingcountrycode' ],
		status: [ 'status', 'linestatus' ],
	};

	function fail( code ) {
		throw new Error( code );
	}

	function trimField( text ) {
		let start = 0, end = text.length;
		while ( start < end && ( text[ start ] === ' ' || text[ start ] === '\t' ) ) start++;
		while ( start < end && ( text[ end - 1 ] === ' ' || text[ end - 1 ] === '\t' ) ) end--;
		return text.slice( start, end );
	}

	function* records( input ) {
		const text = input.replace( /\r\n?/g, '\n' ) + '\n';
		let fields = [], field = '', quoted = false, closed = false;
		for ( let i = 0; i < text.length; i++ ) {
			const char = text[ i ];
			if ( quoted ) {
				if ( char !== '"' ) {
					field += char;
				} else if ( text[ i + 1 ] === '"' ) {
					field += '"';
					i++;
				} else {
					quoted = false;
					closed = true;
				}
			} else if ( char === ',' || char === '\n' ) {
				fields.push( trimField( field ) );
				field = '';
				closed = false;
				if ( fields.length > 64 ) fail( 'columns' );
				if ( char === '\n' ) {
					yield fields;
					fields = [];
				}
			} else if ( closed || ( char === '"' && field !== '' ) ) {
				fail( 'quote' );
			} else if ( char === '"' ) {
				quoted = true;
			} else {
				field += char;
			}
		}
		if ( quoted ) fail( 'quote' );
	}

	function read( bytes, expected ) {
		if ( bytes.length > MAX_BYTES ) fail( 'size' );
		let input;
		try {
			input = new TextDecoder( 'utf-8', { fatal: true } ).decode( bytes );
		} catch {
			fail( 'encoding' );
		}
		if ( /[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/.test( input ) ) fail( 'encoding' );
		const fieldsByKey = new Map(), rows = [];
		let width, number = 0;
		for ( const fields of records( input ) ) {
			number++;
			if ( number === 1 ) {
				width = fields.length;
				fields.forEach( ( label, index ) => {
					const name = label.replace( /[ _-]/g, '' ).replace( /[A-Z]/g, c => c.toLowerCase() );
					for ( const [ key, aliases ] of Object.entries( columns ) ) {
						if ( ! aliases.includes( name ) ) continue;
						if ( fieldsByKey.has( key ) ) fail( 'ambiguous' );
						fieldsByKey.set( key, index );
					}
				} );
				if ( [ 'order', 'sku', 'qty' ].some( key => ! fieldsByKey.has( key ) ) ) fail( 'header' );
				continue;
			}
			if ( fields.length === 1 && fields[ 0 ] === '' ) continue;
			if ( fields.length !== width ) fail( 'width' );
			if ( rows.length >= 5000 ) fail( 'limit' );
			const row = { row: number };
			for ( const key of Object.keys( columns ) ) {
				const value = fields[ fieldsByKey.get( key ) ] ?? '';
				if ( encoder.encode( value ).length > 256 || /[\n\t]/.test( value ) ) fail( 'field' );
				row[ key ] = /^[\p{Z}\uFEFF\u200B]+$/u.test( value ) ? '' : value;
			}
			if ( expected && ! /^(?:active|cancelled|canceled)?$/i.test( row.status ) ) fail( 'status' );
			row.canceled = expected && /^c/i.test( row.status );
			delete row.status;
			rows.push( row );
		}
		if ( ! rows.length ) fail( 'empty' );
		return rows;
	}

	const valid = qty => /^[1-9][0-9]{0,8}$/.test( qty );
	const identity = r => r.order && r.line && r.parcel && JSON.stringify( [ r.order, r.line, r.parcel ] );
	const evidence = ( code, { order, line, sku, parcel }, rows, expected = [], values = [] ) =>
		( { code, order, line, sku, parcel, rows, expected, values } );
	const bytes = input => typeof input === 'string' ? encoder.encode( input ) : new Uint8Array( input );

	async function digest( data ) {
		if ( ! globalThis.crypto?.subtle ) fail( 'crypto' );
		const hash = await crypto.subtle.digest( 'SHA-256', data );
		return Array.from( new Uint8Array( hash ), b => b.toString( 16 ).padStart( 2, '0' ) ).join( '' );
	}

	async function verify( csv, manifest = null ) {
		const source = bytes( csv ), target = manifest === null ? null : bytes( manifest );
		const rows = read( source, false ), reference = target ? read( target, true ) : [];
		const issues = [], splits = [], orders = new Set(), seen = new Map();
		const expected = new Map(), actual = new Map(), groups = new Map(), lines = new Map();
		let unknown = false, canceled = 0, matched = 0;

		for ( const r of reference ) {
			const key = identity( r );
			if ( ! key || ! r.sku || ( ! r.canceled && ! valid( r.qty ) ) ) {
				unknown = true;
				issues.push( evidence( 'invalid_expected', r, [], [ r.row ] ) );
			} else if ( expected.has( key ) ) {
				unknown = true;
				issues.push( evidence( 'repeated_expected', r, [], [ expected.get( key ).row, r.row ] ) );
			} else {
				expected.set( key, r );
				if ( r.canceled ) canceled++;
			}
		}
		for ( const r of rows ) {
			let key = identity( r );
			if ( r.order ) orders.add( r.order );
			if ( ! key ) {
				unknown = true;
				issues.push( evidence( 'missing_key', r, [ r.row ] ) );
				if ( r.order && r.sku ) key = '?' + JSON.stringify( [ r.order, r.line, r.sku, r.parcel ] );
			} else {
				if ( ! actual.has( key ) ) actual.set( key, [] );
				actual.get( key ).push( r.row );
				if ( r.sku && valid( r.qty ) ) {
					const line = JSON.stringify( [ r.order, r.line, r.sku ] );
					if ( ! lines.has( line ) ) lines.set( line, new Map() );
					if ( ! lines.get( line ).has( key ) ) lines.get( line ).set( key, r );
				}
			}
			for ( const field of [ 'sku', 'postal', 'country' ] ) {
				if ( ! r[ field ] ) issues.push( evidence( 'missing_' + field, r, [ r.row ] ) );
			}
			if ( ! valid( r.qty ) ) issues.push( evidence( r.qty === '0' ? 'zero_qty' : 'invalid_qty', r, [ r.row ] ) );
			if ( ! key ) continue;
			const signature = JSON.stringify( [ key, r.sku, r.qty, r.postal, r.country ] );
			if ( seen.has( signature ) ) {
				issues.push( evidence( 'duplicate', r, [ seen.get( signature ), r.row ] ) );
				continue;
			}
			seen.set( signature, r.row );
			const first = groups.get( key );
			if ( ! first ) {
				groups.set( key, r );
				continue;
			}
			const refs = [ first.row, r.row ];
			if ( first.sku !== r.sku ) {
				issues.push( evidence( 'sku_conflict', r, refs, [], [ first.sku, r.sku ] ) );
			} else if ( first.qty !== r.qty ) {
				issues.push( evidence( 'qty_conflict', r, refs, [], [ first.qty, r.qty ] ) );
			} else {
				issues.push( evidence( 'shipping_conflict', r, refs ) );
			}
		}
		for ( const parcels of lines.values() ) {
			if ( parcels.size < 2 ) continue;
			const distinct = Array.from( parcels.values() );
			splits.push( evidence( 'split', distinct[ 0 ], distinct.map( r => r.row ), [], distinct.map( r => r.parcel ) ) );
		}
		const usable = reference.length > 0 && ! unknown;
		if ( usable ) {
			for ( const [ key, t ] of expected ) {
				const refs = [ t.row ], hits = actual.get( key ) ?? [], found = groups.get( key );
				if ( t.canceled ) {
					if ( hits.length ) issues.push( evidence( 'canceled_present', t, hits, refs ) );
				} else if ( ! hits.length ) {
					issues.push( evidence( 'missing_line', t, [], refs ) );
				} else if ( t.sku !== found.sku ) {
					issues.push( evidence( 'wrong_sku', t, hits, refs, [ t.sku, found.sku ] ) );
				} else if ( t.qty !== found.qty ) {
					issues.push( evidence( 'wrong_qty', t, hits, refs, [ t.qty, found.qty ] ) );
				} else if ( hits.length === 1 ) {
					matched++;
				}
			}
			for ( const [ key, hits ] of actual ) {
				if ( ! expected.has( key ) ) issues.push( evidence( 'unexpected', groups.get( key ), hits ) );
			}
		}
		let status = issues.length ? 'hold' : 'verified';
		if ( unknown || ( ! reference.length && ! issues.length ) ) status = 'cannot_verify';
		return {
			version: 1, status, coverage: usable ? 'compared' : 'cannot_verify',
			sha256: await digest( source ), manifest: target ? await digest( target ) : null,
			rows: rows.length, orders: orders.size, expected: usable ? expected.size - canceled : null,
			matched: usable ? matched : null, canceled: usable ? canceled : null, issues, splits,
		};
	}

	globalThis.GroveMarginManifestCheck = Object.freeze( { verify, MAX_BYTES } );
}() );
