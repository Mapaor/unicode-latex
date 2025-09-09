import { replacements, combiningmarks, subsuperscripts } from './unicode-latex-data.js';

export function replace(f) {
    // Catch cases like \not\subset and \not\in and convert them to
    // use the combining character slash as in \slash{\subset}
    f = f.replace(/\\not(\\[A-z]+)/g, '\\slash{$1}');
    
    // escape combining marks with a space after the backslash
    for (const ic in combiningmarks) {
        const c = combiningmarks[ic];

        let i = -1;
        while (
            (i = f.indexOf(c[0], i+1)) > -1
            && f.indexOf("}", i+1) > i
        ) {
            f = f.slice(0, i+1) + ' ' + f.slice(i+1);
        }
    }

    // console.log(replacements);
    for (const ir in replacements) {
        const r = replacements[ir];
        // dirty way of a replaceAll():
        f = f.split(r[0]).join(r[1]);

        if (r[0].slice(-2) == '{}') {
            f = f.split('\\ '+r[0].slice(1)).join(r[1]);
        }
    }

    // expand groups of subscripts: _{01234}
    let isub = -1;
    while (
        (isub = f.indexOf("_{", isub+1)) > -1
        && f.indexOf("}", isub+1) > isub
    ) {
        f = f.slice(0, isub) + '_' + f[isub+2] + '_{' + f.slice(isub+3);
        f = f.replace('_{}', '');
    }

    // expand groups of superscripts: ^{01234}
    let isup = -1;
    while (
        (isup = f.indexOf("^{", isup+1)) > -1
        && f.indexOf("}", isup+1) > isup
    ) {
        f = f.slice(0, isup) + '^' + f[isup+2] + '^{' + f.slice(isup+3);
        f = f.replace('^{}', '');
    }

    // now replace subsuperscripts
    for (const ir in subsuperscripts) {
        const r = subsuperscripts[ir];
        // dirty way of a replaceAll():
        f = f.split(r[0]).join(r[1]);
    }

    // combining marks (unicode char modifies previous char)
    for (const ic in combiningmarks) {
        const c = combiningmarks[ic];

        let i = -1;
        while (
            (i = f.indexOf('\\ '+c[0].slice(1)+'{', i+1)) > -1
            && f.indexOf("}", i+1) > i
        ) {
            const newString = f[i+c[0].length+2] + c[1];
            f = f.slice(0,i)+newString+f.slice(i+1+c[0].length+3);
        }
    }

    return f;
}

// Create reverse mapping for Unicode to LaTeX conversion
function createReverseMapping() {
    const reverseMap = new Map();
    
    // Use the FIRST occurrence of each unicode character in the data
    // (which matches the order they appear in the original data file)
    
    // Process replacements first (in order)
    replacements.forEach(([latex, unicode]) => {
        if (!reverseMap.has(unicode)) {
            reverseMap.set(unicode, latex);
        }
    });
    
    // Then process subsuperscripts (in order)
    subsuperscripts.forEach(([latex, unicode]) => {
        if (!reverseMap.has(unicode)) {
            reverseMap.set(unicode, latex);
        }
    });
    
    return reverseMap;
}

const reverseMapping = createReverseMapping();

function latexToUnicode(text) {
    // Apply the original replace function
    let result = replace(text);
    
    // Remove spaces between alphanumeric characters and Unicode symbols
    // This handles cases like "3 α" -> "3α" 
    result = result.replace(/([a-zA-Z0-9])\s+([^\s\w])/g, '$1$2');
    // Remove spaces between Unicode symbols and alphanumeric characters
    // This handles cases like "α 2" -> "α2"
    result = result.replace(/([^\s\w])\s+([a-zA-Z0-9])/g, '$1$2');
    // Remove spaces between Unicode symbols (including superscripts/subscripts)
    // This handles cases like "ℰ ²" -> "ℰ²"
    result = result.replace(/([^\s\w])\s+([^\s\w])/g, '$1$2');
    // Remove spaces around common mathematical operators
    result = result.replace(/\s*([+\-×÷=])\s*/g, '$1');
    
    return result;
}

function unicodeToLatex(text) {
    let result = '';
    
    // Process each character in the text
    for (let i = 0; i < text.length; i++) {
        const char = text[i];
        
        if (reverseMapping.has(char)) {
            // This is a unicode character that maps to latex
            const latexCommand = reverseMapping.get(char);
            
            // Add the latex command
            if (result.length > 0) {
                result += ' '; // Add space before latex elements
            }
            result += latexCommand;
        } else {
            // This is a regular character
            if (result.length > 0 && result[result.length - 1] !== ' ') {
                result += ' '; // Add space before regular characters if needed
            }
            result += char;
        }
    }
    
    return result;
}

function convertText() {
    const inputText = document.getElementById('input-text');
    const outputText = document.getElementById('output-text');
    const input = inputText.value;
    
    if (window.isLatexToUnicode) {
        outputText.value = latexToUnicode(input);
    } else {
        outputText.value = unicodeToLatex(input);
    }
}

function copyToClipboard(text, buttonId) {
    console.log('Attempting to copy:', text, 'for button:', buttonId); // Debug log
    
    // Use a simpler approach
    if (navigator.clipboard) {
        navigator.clipboard.writeText(text).then(() => {
            console.log('Clipboard write successful');
            showCopySuccess(buttonId);
        }).catch(err => {
            console.error('Clipboard write failed:', err);
            fallbackCopy(text, buttonId);
        });
    } else {
        console.log('Using fallback copy method');
        fallbackCopy(text, buttonId);
    }
}

function fallbackCopy(text, buttonId) {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.select();
    
    try {
        const successful = document.execCommand('copy');
        console.log('Fallback copy successful:', successful);
        if (successful) {
            showCopySuccess(buttonId);
        }
    } catch (err) {
        console.error('Fallback copy failed:', err);
    } finally {
        document.body.removeChild(textArea);
    }
}

function showCopySuccess(buttonId) {
    const button = document.getElementById(buttonId);
    if (!button) {
        console.error('Button not found:', buttonId);
        return;
    }
    
    const icon = button.querySelector('.copy-icon');
    if (!icon) {
        console.error('Icon not found in button:', buttonId);
        return;
    }
    
    // Store original content
    const originalContent = icon.innerHTML;
    console.log('Original icon content:', originalContent);
    
    // Change to checkmark
    icon.innerHTML = '<path d="M20 6L9 17l-5-5"></path>';
    button.classList.add('success');
    console.log('Changed to success state');
    
    // Revert after delay
    setTimeout(() => {
        icon.innerHTML = originalContent;
        button.classList.remove('success');
        console.log('Reverted to original state');
    }, 1500);
}

function setupCopyButtons() {
    const copyInputButton = document.getElementById('copy-input');
    const copyOutputButton = document.getElementById('copy-output');
    const inputText = document.getElementById('input-text');
    const outputText = document.getElementById('output-text');
    
    console.log('Setting up copy buttons...'); // Debug log
    
    if (copyInputButton && copyOutputButton && inputText && outputText) {
        copyInputButton.addEventListener('click', (e) => {
            e.preventDefault();
            console.log('Copy input clicked, text:', inputText.value); // Debug log
            copyToClipboard(inputText.value, 'copy-input');
        });
        
        copyOutputButton.addEventListener('click', (e) => {
            e.preventDefault();
            console.log('Copy output clicked, text:', outputText.value); // Debug log
            copyToClipboard(outputText.value, 'copy-output');
        });
        
        console.log('Copy buttons set up successfully!'); // Debug log
    } else {
        console.error('Could not find copy button elements');
    }
}

function swapInputOutput() {
    const inputText = document.getElementById('input-text');
    const outputText = document.getElementById('output-text');
    const inputLabel = document.getElementById('input-label');
    const outputLabel = document.getElementById('output-label');
    
    // Swap the content
    const tempValue = inputText.value;
    inputText.value = outputText.value;
    outputText.value = tempValue;
    
    // Toggle the mode
    window.isLatexToUnicode = !window.isLatexToUnicode;
    
    // Update labels
    if (window.isLatexToUnicode) {
        inputLabel.textContent = 'LaTeX Input:';
        outputLabel.textContent = 'Unicode Output:';
        inputText.placeholder = 'Type LaTeX commands like \\alpha, \\mathcal{H}, \\beta...';
        outputText.placeholder = 'Unicode characters will appear here...';
    } else {
        inputLabel.textContent = 'Unicode Input:';
        outputLabel.textContent = 'LaTeX Output:';
        inputText.placeholder = 'Type Unicode characters like α, ℋ, β...';
        outputText.placeholder = 'LaTeX commands will appear here...';
    }
    
    // Make the input field readonly/writable accordingly
    outputText.readOnly = true;
    
    // Convert the swapped content
    convertText();
}

// Initialize the application
function initializeApp() {
    window.isLatexToUnicode = true;
    
    const inputText = document.getElementById('input-text');
    const swapButton = document.getElementById('swap-button');
    
    // Event listeners
    inputText.addEventListener('input', convertText);
    swapButton.addEventListener('click', swapInputOutput);
    
    // Setup copy buttons
    setupCopyButtons();
    
    // Convert on page load if there's initial content
    convertText();
}

// Export functions for potential external use
export { latexToUnicode, unicodeToLatex, convertText, swapInputOutput, initializeApp, copyToClipboard, setupCopyButtons, fallbackCopy, showCopySuccess };
