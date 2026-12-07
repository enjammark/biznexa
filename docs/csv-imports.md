# CSV imports

BizNexa supports CSV imports for products/services, customers, suppliers and opening stock balances. Use UTF-8 CSV files. Excel can save a worksheet as CSV UTF-8.

All imports accept up to 500 rows per request. Invalid rows reject the batch. Existing records are never overwritten by catalogue/customer/supplier imports; duplicate SKU/barcode, matching customer contact details, or matching supplier names are reported as skipped.

## Products and services

Required headers: `SKU, Product, Price`

Optional headers: `Type, Barcode, Stock, Reorder level`

- `Type` accepts `PRODUCT` or `SERVICE`; omitted means `PRODUCT`.
- Service rows are imported with zero stock and zero reorder level.
- Existing SKUs and barcodes are skipped, not updated.

Example:

```csv
Type,SKU,Barcode,Product,Price,Stock,Reorder level
PRODUCT,KB-1001,629000100001,Wireless keyboard,12.500,25,5
SERVICE,CONSULT-01,,Consultation service,30.000,0,0
```

## Customers

Required header: `Name`

Optional headers: `Email, Phone`

Existing customers are skipped when email or phone matches; when neither is supplied, an existing matching name is skipped.

## Suppliers

Required header: `Name`

Optional headers: `Contact name, Email, Phone, Address`

Existing supplier names are skipped (case-insensitive).

## Opening stock balances

Required headers: `SKU, Opening stock` (the stock column may also be named `Stock` or `Quantity`).

This import sets each physical product's stock to the stated opening quantity, rather than adding it to the current quantity. Every changed quantity is recorded as an inventory movement with the importing user and before/after counts. Rows with unknown SKUs, duplicate SKUs or invalid quantities reject the whole transaction; no partial opening balances are committed. Re-importing the same quantities is safe and reports them as unchanged.

## Notes

- CSV imports are not XLSX uploads. Save Excel workbooks as CSV UTF-8 first.
- Review the file before importing; the import screen reports imported/skipped counts.
- Back up the BizNexa database before a large opening-balance load.
