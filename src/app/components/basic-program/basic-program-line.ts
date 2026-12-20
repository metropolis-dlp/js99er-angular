export class BasicProgramLine {
    private static BASIC_TOKENS: {[token: number]: string} = {
        0x81: 'ELSE ',
        0x82: ':: ',
        0x83: '!',
        0x84: 'IF ',
        0x85: 'GO ',
        0x86: 'GOTO ',
        0x87: 'GOSUB ',
        0x88: 'RETURN ',
        0x89: 'DEF ',
        0x8a: 'DIM ',
        0x8b: 'END ',
        0x8c: 'FOR ',
        0x8d: 'LET ',
        0x8e: 'BREAK ',
        0x8f: 'UNBREAK ',
        0x90: 'TRACE ',
        0x91: 'UNTRACE ',
        0x92: 'INPUT ',
        0x93: 'DATA ',
        0x94: 'RESTORE ',
        0x95: 'RANDOMIZE ',
        0x96: 'NEXT ',
        0x97: 'READ ',
        0x98: 'STOP ',
        0x99: 'DELETE ',
        0x9a: 'REM ',
        0x9b: 'ON ',
        0x9c: 'PRINT ',
        0x9d: 'CALL ',
        0x9e: 'OPTION ',
        0x9f: 'OPEN ',
        0xa0: 'CLOSE ',
        0xa1: 'SUB ',
        0xa2: 'DISPLAY ',
        0xa3: 'IMAGE ',
        0xa4: 'ACCEPT ',
        0xa5: 'ERROR ',
        0xa6: 'WARNING ',
        0xa7: 'SUBEXIT ',
        0xa8: 'SUBEND ',
        0xa9: 'RUN ',
        0xaa: 'LINPUT ',
        0xb0: 'THEN ',
        0xb1: 'TO ',
        0xb2: 'STEP ',
        0xb3: ',',
        0xb4: ';',
        0xb5: ':',
        0xb6: ')',
        0xb7: '(',
        0xb8: '&',
        0xba: 'OR ',
        0xbb: 'AND ',
        0xbc: 'XOR ',
        0xbd: 'NOT ',
        0xbe: '=',
        0xbf: '<',
        0xc0: '>',
        0xc1: '+', 
        0xc2: '-',
        0xc3: '*',
        0xc4: '/',
        0xc5: '^',
        0xca: 'EOF ',
        0xcb: 'ABS ',
        0xcc: 'ATN ',
        0xcd: 'COS ',
        0xce: 'EXP ',
        0xcf: 'INT ',
        0xd0: 'LOG ',
        0xd1: 'SGN ',
        0xd2: 'SIN ',
        0xd3: 'SQR ',
        0xd4: 'TAN ',
        0xd5: 'LEN ',
        0xd6: 'CHR$ ',
        0xd7: 'RND ',
        0xd8: 'SEG$ ',
        0xd9: 'POS ',
        0xda: 'VAL ',
        0xdb: 'STR$ ',
        0xdc: 'ASC ',
        0xdd: 'PI ',
        0xde: 'REC ',
        0xdf: 'MAX ',
        0xe0: 'MIN ',
        0xe1: 'RPT$ ',
        0xe8: 'NUMERIC ',
        0xe9: 'DIGIT ',
        0xea: 'UALPHA ',
        0xeb: 'SIZE ',
        0xec: 'ALL ',
        0xed: 'USING ',
        0xee: 'BEEP ',
        0xef: 'ERASE ',
        0xf0: 'AT ',
        0xf1: 'BASE ',
        0xf3: 'VARIABLE ',
        0xf4: 'RELATIVE ',
        0xf5: 'INTERNAL ',
        0xf6: 'SEQUENTIAL ',
        0xf7: 'OUTPUT ',
        0xf8: 'UPDATE ',
        0xf9: 'APPEND ',
        0xfa: 'FIXED ',
        0xfb: 'PERMANENT ',
        0xfc: 'TAB ',
        0xfd: '#',
        0xfe: 'VALIDATE '
    };
    private static SPECIAL_CHAR_DOLLAR = 0x24;
    private static TOKENS_WITH_LEFT_SPACE = new Set([0x81, 0x82, 0x86, 0x87, 0xb0, 0xb1, 0xb2, 0xba, 0xbb, 0xbc]);
    private static TOKEN_QUOTED_STRING = 0xc7;
    private static TOKEN_UNQUOTED_STRING = 0xc8;
    private static TOKEN_LINE_NUMBER = 0xc9;
    private static TOKEN_BASIC_REM = 0x83;

    constructor(
        public readonly lineNumber: number,
        public readonly content: Uint8Array,
        public readonly text: string
    ) { 
    }
    
    static decode(number: number, bytes: Uint8Array): BasicProgramLine {
        let result = '';
        let offset = 0;
        if (offset + 2 > bytes.length) {
            throw new Error('Invalid BASIC line: missing line number');
        }

        while (offset < bytes.length) {
            const token = bytes[offset++];
            if (token === this.TOKEN_QUOTED_STRING || token === this.TOKEN_UNQUOTED_STRING) {
                if (offset >= bytes.length) {
                    throw new Error('Quoted string out of bounds');
                }
                const stringLength = bytes[offset++];
                if (offset + stringLength > bytes.length) {
                    throw new Error('Quoted string out of bounds');
                }
                const value = String.fromCharCode(...bytes.subarray(offset, offset + stringLength));
                result += token === this.TOKEN_QUOTED_STRING ? '"' + value + '"' : value;
                offset += stringLength;
            } else if (token === this.TOKEN_LINE_NUMBER) {
                if (offset + 2 > bytes.length) {
                    throw new Error('Reference Line number out of bounds');
                }
                const lineNumber = (bytes[offset] << 8) | bytes[offset + 1];
                result += String(lineNumber > 0x7fff ? lineNumber - 0x10000 : lineNumber);
                offset += 2;
            } else if (token === this.TOKEN_BASIC_REM) {
                const terminator = bytes.indexOf(0, offset);
                result += this.BASIC_TOKENS[token] + String.fromCharCode(...bytes.subarray(
                    offset,
                    terminator >= 0 ? terminator : bytes.length
                ));
                offset = bytes.length;
            } else if (this.BASIC_TOKENS[token] !== undefined) {
                const needsSpace = this.TOKENS_WITH_LEFT_SPACE.has(token) &&
                    result.length > 0 && !/\s$/.test(result);
                result += (needsSpace ? ' ' : '') + this.BASIC_TOKENS[token];
            } else if (this.isIdentifierStart(token)) {
                result += String.fromCharCode(token);
                while (offset < bytes.length && this.isIdentifierPart(bytes[offset])) {
                    result += String.fromCharCode(bytes[offset++]);
                    if (bytes[offset - 1] === this.SPECIAL_CHAR_DOLLAR) {
                        break;
                    }
                }
            } else if (token >= 0x20 && token <= 0x7e) { // All valid ASCII characters
                result += String.fromCharCode(token);
            }
        }

        return new BasicProgramLine(number, bytes, result);
    }

    static parse(line: string): BasicProgramLine {
        const lineMatch = /^\s*(\d+)(?:\s+|$)(.*?)\s*$/.exec(line);
        if (!lineMatch) {
            throw new Error('Invalid BASIC line: missing line number or separator');
        }

        const lineNumber = Number(lineMatch[1]);
        if (!Number.isSafeInteger(lineNumber) || lineNumber < 0 || lineNumber > 0x7fff) {
            throw new Error('Invalid BASIC line number');
        }

        const source = lineMatch[2];
        const content: number[] = [];
        const tokens = Object.keys(this.BASIC_TOKENS)
            .map(key => Number(key))
            .sort((a, b) => this.BASIC_TOKENS[b].trimEnd().length - this.BASIC_TOKENS[a].trimEnd().length);
        const lineReferenceTokens = new Set([0x81, 0x86, 0x87, 0x94, 0x99, 0xa9, 0xb0]);
        let offset = 0;
        let pendingSpaces = 0;
        let previousToken: number | null = null;
        let previousContextToken: number | null = null;
        let expectsLineReference = false;
        let inLineReferenceList = false;

        const appendPendingSpaces = (nextToken?: number): void => {
            if (content.length > 0 &&
                !(previousToken !== null && this.BASIC_TOKENS[previousToken].endsWith(' ')) &&
                !(nextToken !== undefined && this.TOKENS_WITH_LEFT_SPACE.has(nextToken))) {
                for (let i = 0; i < pendingSpaces; i++) {
                    content.push(0x20);
                }
            }
            pendingSpaces = 0;
        };

        const appendCharacter = (character: string): void => {
            const code = character.charCodeAt(0);
            if (code > 0xff) {
                throw new Error('Invalid BASIC character');
            }
            content.push(code);
        };

        const appendString = (quoted: boolean, value: string): void => {
            if (value.length > 0xff) {
                throw new Error('BASIC string is too long');
            }
            content.push(quoted ? this.TOKEN_QUOTED_STRING : this.TOKEN_UNQUOTED_STRING, value.length);
            for (let i = 0; i < value.length; i++) {
                appendCharacter(value[i]);
            }
        };

        const sourceWithoutWhitespace = (): string => source.substring(offset);

        while (offset < source.length) {
            if (/\s/.test(source[offset])) {
                pendingSpaces++;
                offset++;
                continue;
            }

            if (source[offset] === '"') {
                appendPendingSpaces();
                offset++;
                const start = offset;
                while (offset < source.length && source[offset] !== '"') {
                    offset++;
                }
                if (offset >= source.length) {
                    throw new Error('Unterminated BASIC string');
                }
                const value = source.substring(start, offset);
                appendString(true, value);
                offset++;
                previousToken = null;
                previousContextToken = null;
                expectsLineReference = false;
                inLineReferenceList = false;
                continue;
            }

            const remainder = sourceWithoutWhitespace();
            const numberMatch = /^(?:\d+(?:\.\d*)?|\.\d+)(?:[Ee][+-]?\d+)?/.exec(remainder);
            if (numberMatch) {
                appendPendingSpaces();
                const numberText = numberMatch[0];
                if (expectsLineReference) {
                    if (!/^\d+$/.test(numberText)) {
                        throw new Error('Invalid BASIC line reference');
                    }
                    const reference = Number(numberText);
                    if (!Number.isSafeInteger(reference) || reference < 0 || reference > 0x7fff) {
                        throw new Error('Invalid BASIC line reference');
                    }
                    content.push(this.TOKEN_LINE_NUMBER, (reference >> 8) & 0xff, reference & 0xff);
                    previousToken = null;
                    previousContextToken = this.TOKEN_LINE_NUMBER;
                    expectsLineReference = false;
                    inLineReferenceList = true;
                } else {
                    for (let i = 0; i < numberText.length; i++) {
                        appendCharacter(numberText[i]);
                    }
                    previousToken = null;
                    previousContextToken = null;
                    inLineReferenceList = false;
                }
                offset += numberText.length;
                continue;
            }

            let identifierLength = 0;
            if (this.isIdentifierStart(remainder.charCodeAt(0))) {
                identifierLength = 1;
                while (identifierLength < remainder.length) {
                    const character = remainder[identifierLength];
                    if (character === '$') {
                        identifierLength++;
                        break;
                    }
                    if (!this.isIdentifierPart(character.charCodeAt(0))) {
                        break;
                    }
                    identifierLength++;
                }
            }
            let matchedToken: number | undefined;
            let matchedTokenText: string | undefined;
            for (const token of tokens) {
                const tokenText = this.BASIC_TOKENS[token].trimEnd();
                if (remainder.substring(0, tokenText.length).toUpperCase() !== tokenText) {
                    continue;
                }
                const nextCharacter = remainder[tokenText.length];
                if (/^[A-Za-z]/.test(tokenText) && nextCharacter &&
                    this.isIdentifierPart(nextCharacter.charCodeAt(0))) {
                    continue;
                }
                matchedToken = token;
                matchedTokenText = tokenText;
                break;
            }

            if (matchedToken !== undefined && matchedTokenText !== undefined) {
                appendPendingSpaces(matchedToken);
                content.push(matchedToken);
                offset += matchedTokenText.length;

                if (matchedToken === this.TOKEN_BASIC_REM) {
                    while (offset < source.length) {
                        appendCharacter(source[offset++]);
                    }
                    break;
                }

                if (matchedToken === 0x9a) {
                    if (/\s/.test(source[offset] || '')) {
                        offset++;
                    }
                    while (offset < source.length) {
                        appendCharacter(source[offset++]);
                    }
                    break;
                }

                if (matchedToken === 0xb3 && inLineReferenceList) {
                    expectsLineReference = true;
                } else {
                    expectsLineReference = lineReferenceTokens.has(matchedToken) ||
                        (matchedToken === 0xb1 && previousContextToken === 0x85);
                    inLineReferenceList = false;
                }
                previousToken = matchedToken;
                previousContextToken = matchedToken;
                continue;
            }

            if (identifierLength > 0) {
                appendPendingSpaces();
                for (let i = 0; i < identifierLength; i++) {
                    appendCharacter(remainder[i]);
                }
                offset += identifierLength;
                previousToken = null;
                previousContextToken = null;
                expectsLineReference = false;
                inLineReferenceList = false;
                continue;
            }

            appendPendingSpaces();
            const character = source[offset++];
            if (character.charCodeAt(0) < 0x20 || character.charCodeAt(0) > 0x7e) {
                throw new Error('Invalid BASIC character');
            }
            appendCharacter(character);
            previousToken = null;
            previousContextToken = null;
            expectsLineReference = false;
            inLineReferenceList = false;
        }

        content.push(0);
        if (content.length < 2) {
            content.push(0);
        }
        return this.decode(lineNumber, new Uint8Array(content));
    }

    private static readonly  identifierStart = /^[a-zA-Z\\[\]@_]$/;
    private static isIdentifierStart = (char: number): boolean =>
        this.identifierStart.test(String.fromCharCode(char));

    private static readonly identifierPart = /^[0-9$]$/;
    private static isIdentifierPart = (char: number): boolean =>
        this.isIdentifierStart(char) || this.identifierPart.test(String.fromCharCode(char));
  }