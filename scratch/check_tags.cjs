
const fs = require('fs');

const content = fs.readFileSync('c:/Users/90544/OneDrive/Masaüstü/Yeni klasör (3)/src/pages/AdminPanel.tsx', 'utf8');

function checkTags(text) {
    const stack = [];
    // Only lowercase HTML tags
    const tagRegex = /<(\/?[a-z1-6]+)(?:\s+[^>]*?)?(\/?)>/gi;
    
    const selfClosing = new Set(['input', 'img', 'br', 'hr', 'link', 'meta']);

    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        let match;
        const regexClone = new RegExp(tagRegex);
        while ((match = regexClone.exec(line)) !== null) {
            const fullTag = match[0];
            const tagName = match[1].toLowerCase();
            const isClosingInline = match[2] === '/';
            
            if (isClosingInline || selfClosing.has(tagName)) continue;
            
            if (tagName.startsWith('/')) {
                const name = tagName.substring(1).toLowerCase();
                if (stack.length === 0) {
                    console.log(`Extra closing tag </${name}> at line ${i + 1}`);
                } else {
                    const last = stack.pop();
                    if (last.tag !== name) {
                        console.log(`Mismatch at line ${i + 1}: Expected </${last.tag}> (opened at ${last.line}) but found </${name}>`);
                        // Push back to try to keep going
                        stack.push(last);
                    }
                }
            } else {
                stack.push({ tag: tagName, line: i + 1 });
            }
        }
        
        // Handle Fragments <> and </>
        // Using a more specific search to avoid bitwise or generics
        // In JSX, <> and </> are usually on their own or with whitespace
        const fragOpen = (line.match(/(^|\s)<>(\s|$)/g) || []).length;
        const fragClose = (line.match(/(^|\s)<\/>(\s|$)/g) || []).length;
        
        // Wait, frag matches might be multiple.
        for(let j=0; j<fragOpen; j++) stack.push({tag: 'fragment', line: i+1});
        for(let j=0; j<fragClose; j++) {
            if (stack.length === 0) {
                console.log(`Extra closing tag </> at line ${i + 1}`);
            } else {
                const last = stack.pop();
                if (last.tag !== 'fragment') {
                    console.log(`Mismatch at line ${i + 1}: Expected </${last.tag}> (opened at ${last.line}) but found </>`);
                    stack.push(last);
                }
            }
        }
    }
    
    while (stack.length > 0) {
        const last = stack.pop();
        console.log(`Unclosed tag <${last.tag}> at line ${last.line}`);
    }
}

checkTags(content);
