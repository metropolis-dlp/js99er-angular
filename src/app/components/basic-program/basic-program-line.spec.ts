import {BasicProgramLine} from './basic-program-line';

describe('BasicProgramLine.parse', () => {
    it('parses a line number, BASIC tokens, identifiers, and a line reference', () => {
        const line = BasicProgramLine.parse('100 FOR ROW=1 TO 20');
        const goto = BasicProgramLine.parse('5 GOTO 300');

        expect(line.lineNumber).toBe(100);
        expect(Array.from(line.content)).toEqual([
            0x8c, 0x52, 0x4f, 0x57, 0xbe, 0x31, 0xb1, 0x32, 0x30, 0x00
        ]);
        expect(line.text).toBe('FOR ROW=1 TO 20');
        expect(Array.from(goto.content)).toEqual([0x86, 0xc9, 0x01, 0x2c, 0x00]);
        expect(goto.text).toBe('GOTO 300');
    });

    it('does not tokenize keywords that are part of identifiers', () => {
        const line = BasicProgramLine.parse('10 IFX=1');

        expect(Array.from(line.content)).toEqual([0x49, 0x46, 0x58, 0xbe, 0x31, 0x00]);
        expect(line.text).toBe('IFX=1');
    });

    it('preserves spacing in the short REM comment form', () => {
        const line = BasicProgramLine.parse('10 ! a comment');

        expect(line.text).toBe('! a comment');
    });

    it('throws for malformed line numbers and unterminated strings', () => {
        expect(() => BasicProgramLine.parse('PRINT "HELLO"')).toThrowError();
        expect(() => BasicProgramLine.parse('10 PRINT "HELLO')).toThrowError();
    });
});
