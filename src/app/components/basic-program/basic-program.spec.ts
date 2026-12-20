import {BasicProgram} from './basic-program';

describe('BasicProgram', () => {
    let ramData: Uint8Array;
    let vdpData: Uint8Array;
    let ram: {
        getWord: (addr: number) => number;
        setPADWord: (addr: number, word: number) => void;
    };
    let vdp: {
        getByte: (addr: number) => number;
        getMemorySize: () => number;
        getRAM: () => Uint8Array;
        getWord: (addr: number) => number;
        setByte: (addr: number, value: number) => void;
    };

    beforeEach(() => {
        ramData = new Uint8Array(0x10000);
        vdpData = new Uint8Array(0x4000);
        ram = {
            getWord: addr => ramData[addr] << 8 | ramData[addr + 1],
            setPADWord: (addr, word) => {
                ramData[addr] = word >> 8;
                ramData[addr + 1] = word & 0xff;
            }
        };
        vdp = {
            getByte: addr => vdpData[addr],
            getMemorySize: () => vdpData.length,
            getRAM: () => vdpData,
            getWord: addr => vdpData[addr] << 8 | vdpData[addr + 1],
            setByte: (addr, value) => {
                vdpData[addr] = value;
            }
        };
    });

    it('loads sorted tokenized lines, a VDP line table, and RAM table pointers', () => {
        BasicProgram.load(ram, vdp, ['20 END', '10 PRINT "HI"']);

        expect(ram.getWord(0x8330)).toBe(0x2000);
        expect(ram.getWord(0x8332)).toBe(0x2008);
        expect(vdp.getWord(0x2000)).toBe(10);
        expect(vdp.getWord(0x2002)).toBe(0x2009);
        expect(vdp.getByte(0x2008)).toBe(6);
        expect(Array.from(vdpData.subarray(0x2009, 0x200f))).toEqual([
            0x9c, 0xc7, 2, 0x48, 0x49, 0
        ]);
        expect(BasicProgram.decode(ram, vdp).lines.map(line => `${line.lineNumber} ${line.text.trimEnd()}`)).toEqual([
            '10 PRINT "HI"',
            '20 END'
        ]);
    });

    it('sets equal table bounds for an empty program', () => {
        BasicProgram.load(ram, vdp, []);

        expect(ram.getWord(0x8330)).toBe(0x2000);
        expect(ram.getWord(0x8332)).toBe(0x2000);
        expect(BasicProgram.decode(ram, vdp).lines).toEqual([]);
    });

    it('rejects duplicate line numbers, overlong lines, and insufficient VDP capacity', () => {
        expect(() => BasicProgram.load(ram, vdp, ['10 END', '10 STOP'])).toThrowError();
        expect(() => BasicProgram.load(ram, vdp, ['10 ' + 'A'.repeat(256)])).toThrowError();
        vdp.getMemorySize = () => 0x2000;
        expect(() => BasicProgram.load(ram, vdp, ['10 END'])).toThrowError();
        expect(ram.getWord(0x8330)).toBe(0);
        expect(ram.getWord(0x8332)).toBe(0);
    });
});
