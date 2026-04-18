
import fs from 'fs';

const content = fs.readFileSync('c:/Users/90544/OneDrive/Masaüstü/Yeni klasör (3)/src/pages/AdminPanel.tsx', 'utf8');

function checkTags(text: string) {
    const stack: { tag: string, line: number }[] = [];
    // Regex to match <tag ...> or </tag>
    // Avoiding self-closing tags like <img ... /> or <X ... />
    const tagRegex = /<(\/?[a-z1-6]+)(?:\s+[^>]*)?>/gi;
    
    let match;
    const lines = text.split('\n');
    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        while ((match = tagRegex.exec(line)) !== null) {
            const fullTag = match[0];
            const tagName = match[1];
            
            if (fullTag.endsWith('/>')) continue; // Self-closing
            
            if (tagName.startsWith('/')) {
                const name = tagName.substring(1).toLowerCase();
                if (stack.length === 0) {
                    console.log(`Extra closing tag </${name}> at line ${i + 1}`);
                } else {
                    const last = stack.pop();
                    if (last?.tag !== name) {
                        console.log(`Mismatch: Expected </${last?.tag}> but found </${name}> at line ${i + 1} (Opening tag at line ${last?.line})`);
                    }
                }
            } else {
                stack.push({ tag: tagName.toLowerCase(), line: i + 1 });
            }
        }
    }
    
    while (stack.length > 0) {
        const last = stack.pop();
        console.log(`Unclosed tag <${last?.tag}> at line ${last?.line}`);
    }
}

checkTags(content);
