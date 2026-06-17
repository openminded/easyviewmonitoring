const fs = require('fs');
const html = fs.readFileSync('./public/index.html', 'utf8');
const scriptMatch = html.match(/<script>([\s\S]*?)<\/script>/);
if (scriptMatch) {
    const js = scriptMatch[1];
    try {
        new Function(js);
        console.log("Syntax is OK!");
    } catch (e) {
        console.error("Syntax Error:", e);
    }
} else {
    console.log("No script found");
}
