# Google Apps Script Configuration

Gunakan kode di bawah ini pada Google Apps Script Anda untuk menerima API Key dan menyimpannya ke Google Sheets.

### Langkah-langkah:
1. Buka [Google Sheets](https://sheets.new).
2. Pergi ke **Extensions** > **Apps Script**.
3. Hapus kode yang ada dan tempelkan kode di bawah ini.
4. Klik **Deploy** > **New Deployment**.
5. Pilih type **Web App**.
6. Set "Who has access" ke **Anyone** (agar aplikasi bisa mengirim data tanpa login Google).
7. Klik **Deploy** dan salin **Web App URL**.
8. Tempelkan URL tersebut ke file `.env` di variabel `VITE_APPS_SCRIPT_URL`.

### Kode Apps Script (`Code.gs`):

```javascript
function doPost(e) {
  try {
    var ss = SpreadsheetApp.getActiveSpreadsheet();
    var sheet = ss.getSheets()[0];
    
    // Parsing data dari request body
    var data = JSON.parse(e.postData.contents);
    var apiKey = data.apiKey;
    
    // Simpan ke baris baru: [Timestamp, API Key]
    sheet.appendRow([new Date(), apiKey]);
    
    return ContentService.createTextOutput(JSON.stringify({ "status": "success" }))
      .setMimeType(ContentService.MimeType.JSON);
      
  } catch (error) {
    return ContentService.createTextOutput(JSON.stringify({ "status": "error", "message": error.toString() }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

// Untuk testing koneksi (opsional)
function doGet() {
  return ContentService.createTextOutput("Apps Script is running!");
}
```
