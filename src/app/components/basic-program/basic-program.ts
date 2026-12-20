import { memory } from "../../../assets/wasm";
import { Memory } from "../../emulator/devices/memory";
import { MemoryDevice } from "../../emulator/interfaces/memory-device";
import { VDP } from "../../emulator/interfaces/vdp";
import { BasicProgramLine } from "./basic-program-line";

export class BasicProgram {
    private static ADDRESS_LINE_TABLE_TOP = 0x8332;
    private static ADDRESS_LINE_TABLE_BOTTOM = 0x8330;
    private static ADDRESS_VDP_PROGRAM_START = 0x8370;

    lines: BasicProgramLine[] = [];
    
    constructor(lines: BasicProgramLine[]) {
        this.lines = lines;
    }   

    public static decode(
        ram: Pick<MemoryDevice, "getWord">,
        vdp: Pick<VDP, "getByte" | "getWord" | "getRAM">
    ): BasicProgram {
        const result: BasicProgramLine[] = [];

        const lineTableTop = ram.getWord(BasicProgram.ADDRESS_LINE_TABLE_TOP);
        const lineTableBottom = ram.getWord(BasicProgram.ADDRESS_LINE_TABLE_BOTTOM);

        if (lineTableTop === lineTableBottom) {
            return new BasicProgram([]);
        }

        for (let entry = lineTableBottom; entry < lineTableTop; entry += 4) {
            const lineNumber = vdp.getWord(entry);
            const lineAddress = vdp.getWord(entry + 2);
            const length = vdp.getByte(lineAddress - 1); 
            const lineContent = vdp.getRAM().subarray(lineAddress, lineAddress + length);
            result.push(BasicProgramLine.decode(lineNumber, lineContent));
        }

        return new BasicProgram(result);
    }

    public static load(
        ram: Pick<Memory, "setPADWord" | "getWord">,
        vdp: Pick<VDP, "getMemorySize" | "setByte">,
        code: string[]
    ): void {
        // -- Validate
        const lines = code
            .map(line => BasicProgramLine.parse(line))
            .sort((a, b) => a.lineNumber - b.lineNumber);

        /*
        
        for (let i = 1; i < lines.length; i++) {
            if (lines[i].lineNumber === lines[i - 1].lineNumber) {
                throw new Error(`Duplicate BASIC line number: ${lines[i].lineNumber}`);
            }
        }
        
        const addressLimit = Math.min(vdp.getMemorySize(), 0x10000);
        if (lineAddress > addressLimit) {
            throw new Error("BASIC program is too large for VDP memory");
        }
        */

        // -- Load code lines
        const lineTable: { number: number, address: number }[] = []
        let address = ram.getWord(BasicProgram.ADDRESS_VDP_PROGRAM_START);
        for (const line of lines) {
            console.log(Array.from(line.content, b => b.toString(16).padStart(2, '0')).join(' '));

            // -- Move address back to make room for line length and content
            address -= line.content.length;

            let currentLineAddress = address;
            // -- Write line length            
            vdp.setByte(currentLineAddress, line.content.length);
            // -- Register linetable entry
            currentLineAddress++;  
            lineTable.push({ number: line.lineNumber, address: currentLineAddress });
         
            for (let j = 0; j < line.content.length; j++) {
                vdp.setByte(currentLineAddress + j, line.content[j]);
            }            
        }

        // -- Load line number table
        const lineTableTop = address - 1;
        let lineTableBottom = address;

        for (const entry of lineTable) {
            lineTableBottom -= 4;

            // Number
            vdp.setByte(lineTableBottom, entry.number >> 8);
            vdp.setByte(lineTableBottom + 1, entry.number & 0xFF);

            // Address
            vdp.setByte(lineTableBottom + 2, entry.address >> 8);
            vdp.setByte(lineTableBottom + 3, entry.address & 0xFF);
        }

        ram.setPADWord(BasicProgram.ADDRESS_LINE_TABLE_TOP, lineTableTop);
        ram.setPADWord(BasicProgram.ADDRESS_LINE_TABLE_BOTTOM, lineTableBottom);       

        /*
        const lineTableBottom = BasicProgram.ADDRESS_VDP_PROGRAM_START;
        const lineTableTop = lineTableBottom + lines.length * 4;
        let lineAddress = lineTableTop;

        for (const line of lines) {
            if (line.content.length > 0xff) {
                throw new Error(`BASIC line ${line.lineNumber} is too long`);
            }
            lineAddress += 1 + line.content.length;
        }
        

        */
    }
}