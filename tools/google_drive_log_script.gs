/**
 * Google Apps Script — Salvar logs do Multcar Pro direto em uma pasta no Google Drive
 *
 * Como configurar (quando quiser, é opcional):
 * 1. Acesse https://script.google.com/ e clique em "Novo projeto".
 * 2. Apague o código inicial e cole este arquivo inteiro.
 * 3. Clique em "Implantar" → "Nova implantação" → Tipo: "App da Web".
 * 4. Em "Executar como": "Eu" | Em "Quem tem acesso": "Qualquer pessoa".
 * 5. Clique em "Implantar", autorize o acesso ao Drive e copie a URL gerada.
 * 6. No Multcar Pro → Diagnóstico BLE → cole a URL em "URL do Google Drive (Apps Script)" → Salvar.
 */
function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents || '{}');
    var folderName = 'Multcar_Logs';
    var folders = DriveApp.getFoldersByName(folderName);
    var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(folderName);

    var filename = data.filename || ('multcar_log_' + new Date().toISOString().replace(/[:.]/g, '-') + '.txt');
    var content = data.content || '';
    var file = folder.createFile(filename, content, MimeType.PLAIN_TEXT);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, id: file.getId(), name: filename }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}
