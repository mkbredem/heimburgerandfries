/**
 * Adds (or refreshes) an "How to approve" tab in the "Share a dish — responses"
 * sheet with instructions for family approvers. Safe to run again: it rewrites the tab.
 */
function addInstructionsTab() {
  var ss = SpreadsheetApp.openById('1Sn7QH1kkAFqk11y9v-DeYDm08nkGFihMuMKFhRCA494');
  var name = 'How to approve';
  var tab = ss.getSheetByName(name) || ss.insertSheet(name, 0);
  tab.clear();

  var rows = [
    ['How to approve family submissions'],
    [''],
    ['WHAT HAPPENS'],
    ['Every submission from heimburgerandfries.com arrives as a new row on the "Form Responses" tab.'],
    ['Nothing appears on the website until someone sets its Status to Approved.'],
    ['About every 15 minutes, approved rows are published and the time is written in the Imported column. The website updates about 3 minutes later.'],
    ['Only the first name is shown on the website. Email addresses are never published.'],
    [''],
    ['TO REVIEW A SUBMISSION'],
    ['1. Read the new row. Click a photo link to see the photo.'],
    ['2. Fix any mistakes first (see below). Edits must be made BEFORE you approve.'],
    ['3. Set Status to Approved to publish it, or Rejected if it should not go on the site.'],
    ['4. Leave the Imported column alone.'],
    [''],
    ['FIXING MISTAKES BEFORE YOU APPROVE'],
    ['• Your first name: one first name only. It is shown on the website.'],
    ['• Which recipe?: must match a recipe title on the website exactly, for example "Lemon Tea Bread".'],
    ['• Ingredients: one ingredient per line. Press Ctrl+Enter (Windows) or Cmd+Enter (Mac) inside a cell to start a new line.'],
    ['• Directions: one step per line. The website numbers the steps, so you do not need to type 1, 2, 3 or "Step 1".'],
    ['• Recipes copied from web pages or PDFs sometimes have odd letters, such as "Nour" for "flour" or "four" for "flour". Fix those.'],
    [''],
    ['FIXING SOMETHING THAT IS ALREADY ON THE WEBSITE'],
    ['1. Correct the cells in the row.'],
    ['2. Delete the date in that row\'s Imported cell.'],
    ['3. Within about 15 minutes the corrected version replaces the old one on the website.'],
    [''],
    ['IF THE IMPORTED COLUMN SAYS "Error: …"'],
    ['The message says what is wrong. Most often "Which recipe?" does not match a recipe title on the website.'],
    ['Fix the cell, then delete the error message in Imported so it is tried again. If you are not sure, tell Michael.'],
    [''],
    ['TO TAKE SOMETHING DOWN'],
    ['Set Status to Rejected and tell Michael which recipe and entry to remove.']
  ];
  tab.getRange(1, 1, rows.length, 1).setValues(rows).setWrap(true).setVerticalAlignment('top');
  tab.setColumnWidth(1, 820);
  tab.getRange('A1').setFontSize(16).setFontWeight('bold');
  [3, 9, 15, 22, 27, 31].forEach(function (r) { tab.getRange(r, 1).setFontWeight('bold').setFontColor('#A8324F'); });
  tab.setHiddenGridlines(true);
  tab.setTabColor('#A8324F');

  // Short reminder note on the Status header of the responses tab.
  ss.getSheets().forEach(function (s) {
    if (!s.getFormUrl()) return;
    var headers = s.getRange(1, 1, 1, s.getLastColumn()).getValues()[0];
    var col = headers.indexOf('Status');
    if (col >= 0) s.getRange(1, col + 1).setNote('Fix any mistakes in the row first, then choose Approved. See the "How to approve" tab.');
  });
  Logger.log('Added the "' + name + '" tab.');
}
