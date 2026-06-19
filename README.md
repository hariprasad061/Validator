# XML Validation Portal

A user-friendly XML validation portal with:
- XML input and file upload
- XSD schema input and upload
- Custom validation rules using XPath
- Validation summary and detail reporting

## Setup

1. Install dependencies:
   ```bash
   npm run install-all
   ```

2. Start the app:
   ```bash
   npm run dev
   ```

3. Open the portal at `http://localhost:5173`

## Usage

- Paste XML and XSD content or upload files.
- Upload an Excel workbook containing a sheet named `Rules`.
- The portal validates the XML format against the XSD first.
- If the schema passes, the portal evaluates the Rules sheet and reports pass/fail reasons.
 - Before validating, select the payment rail (e.g., `CBPR+`, `CHAPS`, `TARGET2`, `EBA`, `SIC`) and the message type (e.g., `pacs.008.001.08`).
 - The selected rail and message type are sent with the validation request and shown in the results.
