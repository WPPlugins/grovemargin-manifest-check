=== GroveMargin Manifest Check for WooCommerce ===
Contributors: redpeaksoftware
Tags: woocommerce, csv, order export, shipping, fulfillment
Requires at least: 6.5
Tested up to: 7.2
Requires PHP: 8.0
Stable tag: 1.0.0
License: GPLv2 or later
License URI: https://www.gnu.org/licenses/gpl-2.0.html

Check warehouse CSVs for repeated lines, conflicting quantities and missing shipping fields. Preserve valid parcel splits before fulfillment.

== Description ==

GroveMargin Manifest Check adds a read-only check under WooCommerce > Manifest Check. Select a warehouse CSV before handing it to a third-party logistics provider (3PL). The verifier keeps every source row, including items split across different parcels.

* Inspect duplicate allocations, conflicting quantities or SKUs, blank shipping postcodes or countries, missing SKUs and zero or invalid quantities.
* Compare an optional expected-lines CSV from the same cutoff. Review missing, unexpected, mismatched and canceled allocations.
* Expand findings to see source record numbers and differences. Review preserved parcel splits separately.
* Download a plain-text Pre-3PL Verification Certificate or the full JSON diff summary with SHA-256 input hashes.

No account, subscription or service is required. The plugin does not read or modify store orders. It declares compatibility with High-Performance Order Storage (HPOS).

= Free and optional Pro features =

All checks above, including a manual comparison and both report downloads, are free. A separate GroveMargin Pro add-on ($149/year) adds scheduled pre-cutoff audits, 15 3PL and carrier presets, HS codes and international customs checks, PO Box carrier blocks, insurance high-value holds, Clean CSV exports, SHA-256 diff certificates and local signed alert hooks. This free plugin includes no checkout, license check or premium code.

= Privacy =

The admin screen reads files in browser memory. It makes no uploads, telemetry requests or external calls and saves no batch history. WP-CLI reads local files on the machine running the command. Include only operational fields. Omit names, street addresses, payment and financial data. Reports include order, line, SKU and parcel identifiers. Keep downloads private. Postal and country values are excluded from reports.

= Artwork and licensing =

Red Peak Software LLC created the shield emblem (assets/caliper-shield.webp) and parcel inspection illustration (assets/cartons-loupe.webp) from original geometric drawings for this plugin. Both are licensed under GPLv2 or later, like the code. No third-party images or fonts are embedded.

== Installation ==

1. Install and activate WooCommerce. Use WordPress 6.5 or later with PHP 8.0 or later.
2. Install the grovemargin-manifest-check folder under wp-content/plugins and activate GroveMargin Manifest Check for WooCommerce.
3. Open WooCommerce > Manifest Check with a user who can manage WooCommerce. Use a current browser with JavaScript and Web Crypto on HTTPS or localhost.
4. Choose a warehouse CSV. Optionally add expected lines for the same cutoff and select Verify export.
5. Review findings before handoff. Correct the source export and run a new verification if necessary.

== Frequently Asked Questions ==

= Which CSV format is accepted? =

Use UTF-8, comma-separated values and a header. Each file supports up to 2 MiB, 5,000 data rows and 64 columns. Mapped fields are limited to 256 bytes each. Use double quotes around commas and double embedded quotes. Header case, spaces, hyphens and underscores are ignored.

Example warehouse export:

`Order,Line,SKU,Qty,Parcel,Postal,Country
100,1,A,2,P1,10001,US
100,1,A,1,P2,10001,US`

Order, SKU and Qty headers are required. Order ID, Line Item ID, Quantity, Parcel ID, Shipping Postcode and Shipping Country are also recognized. Keep identifiers as text. Use positive integers of up to nine digits without leading zeros for quantities. Postal and country checks test presence only. Other columns are ignored.

= How do I check for a dropped parcel? =

Supply an independent expected file with one row per allocation. Each allocation is identified by order, stable order line ID and parcel ID. Use a consistent parcel ID even for a single parcel. Identifiers and SKUs are case-sensitive after trimming outer spaces and tabs. Different lines may share a SKU. Quantities can differ between parcels. A repeated key with identical mapped fulfillment fields is a duplicate even if unrelated columns differ.

Example expected file:

`Order,Line,SKU,Qty,Parcel,Status
100,1,A,2,P1,active
100,1,A,1,P2,active
101,1,B,1,P3,canceled`

Status applies to expected lines only. Blank or omitted means active. Canceled or cancelled lines are excluded from expected totals and flagged if exported. Canceled quantities may be blank. Select both files for the same cutoff. The verifier cannot establish the cutoff or independently confirm the reference.

= What do the results mean? =

Verified means the supplied allocations matched a valid reference and all file checks passed. Hold for review means at least one finding requires attention. Cannot verify means essential keys or valid reference data are unavailable. Without a reference, completeness always remains unverified even if file checks find no issues. An incomplete key may still yield a review hint for the same order and SKU.

Matched counts unique allocations with matching keys, SKUs and quantities. Shipping checks are separate. Source references count logical CSV records starting with the header as record 1. Blank records are skipped but count toward numbering. Reports are unsigned and do not authorize dispatch or prove that a file came from WooCommerce.

= Can I run a local check from the command line? =

With WP-CLI, use `wp grovemargin-manifest verify export.csv expected.csv` or omit the second path for a single-file check. Output is JSON. Exit 0 means verified, 2 means review or incomplete evidence, and 1 indicates an input error. No files are changed.

== Screenshots ==

1. A pre-3PL certificate and diff summary with source rows and preserved parcel splits.

== Changelog ==

= 1.0.0 =
* Initial release with browser and PHP verification, optional expected-line comparison and local reports.

== Upgrade Notice ==

= 1.0.0 =
Initial release. No migration is required.
