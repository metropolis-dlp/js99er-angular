import {Component, inject, OnInit, signal} from '@angular/core';
import {TI994A} from '../../emulator/devices/ti994a';
import { BasicProgram } from './basic-program';
import { EventDispatcherService } from '../../services/event-dispatcher.service';
import { ConsoleEventType } from '../../classes/console-event';
import { CommandDispatcherService } from '../../services/command-dispatcher.service';
import { Util } from '../../classes/util';

@Component({
    selector: 'basic-program',
    templateUrl: './basic-program.component.html',
    styleUrls: ['./basic-program.component.css'],
    standalone: false
})
export class BasicProgramComponent implements OnInit {
    private readonly eventDispatcherService = inject(EventDispatcherService);
    private readonly commandDispatcherService = inject(CommandDispatcherService);

    private ti994A: TI994A;

    programText = signal('');

    lineTableTop = signal('--');
    lineTableBottom = signal('--');
    lastByteOfStatementsList = signal('--');
    lineNumberTableView = signal('');
    vdpMemoryView = signal('');

    ngOnInit(): void {
        this.eventDispatcherService.subscribe(event => {
            if (event.type === ConsoleEventType.READY) {
                this.ti994A = event.data;
            }
        });
    }

    onTextFocus(): void {
        this.commandDispatcherService.stopKeyboard();
    }

    onTextBlur(): void {
        this.commandDispatcherService.startKeyboard();
    }

    storeInMemory(): void {
        if (!this.ti994A) {
            return;
        }

        BasicProgram.load(
            this.ti994A.getMemory(),
            this.ti994A.getVDP(),
            this.programText().split(/\r?\n/));
        this.dumpCode();
    }

    getFromMemory(): void {
        if (!this.ti994A) {
            this.programText.set('No BASIC program in memory.');
            return;
        }

        const prog = BasicProgram.decode(this.ti994A.getMemory(), this.ti994A.getVDP());
        const decoded = prog.lines
            .sort((a, b) => a.lineNumber - b.lineNumber)
            .map(line => line.lineNumber + ' ' + line.text.trimEnd()).join('\n');
        this.programText.set(decoded === null ?
            'Unable to decode BASIC program in memory.' :
            decoded || 'No BASIC program in memory.');

        this.dumpCode();
    }

    dumpCode(): void {
        if (!this.ti994A) {
            this.lineTableTop.set('--');
            this.lineTableBottom.set('--');
            this.lastByteOfStatementsList.set('--');
            this.lineNumberTableView.set('');
            this.vdpMemoryView.set('');
            return;
        }

        const memory = this.ti994A.getMemory();
        const vdp = this.ti994A.getVDP();

        const lineTableTop = memory.getWord(0x8332);
        const lineTableBottom = memory.getWord(0x8330);
        const lastByteOfStatementsList = memory.getWord(0x8370);

        this.lineTableTop.set(Util.toHexWord(lineTableTop));
        this.lineTableBottom.set(Util.toHexWord(lineTableBottom));
        this.lastByteOfStatementsList.set(Util.toHexWord(lastByteOfStatementsList));

        if (lineTableBottom <= lineTableTop) {
            this.lineNumberTableView.set(
                this.formatHexView(lineTableBottom, lineTableTop, addr => vdp.getByte(addr))
            );
        } else {
            this.lineNumberTableView.set('');
        }

        const codeStart = lineTableTop + 1;
        if (codeStart <= lastByteOfStatementsList) {
            this.vdpMemoryView.set(
                this.formatHexView(codeStart, lastByteOfStatementsList, addr => vdp.getByte(addr))
            );
        } else {
            this.vdpMemoryView.set('');
        }
    }

    private formatHexView(start: number, end: number, getByte: (addr: number) => number): string {
        if (start > end) {
            return '';
        }

        const width = 16;
        const lines: string[] = [];

        for (let rowStart = start; rowStart <= end; rowStart += width) {
            const hexBytes: string[] = [];
            let ascii = '';

            for (let i = 0; i < width; i++) {
                const address = rowStart + i;
                if (address <= end) {
                    const byte = getByte(address) & 0xFF;
                    hexBytes.push(Util.toHexByteShort(byte));
                    ascii += byte >= 32 && byte < 127 ? String.fromCharCode(byte) : '\u25a1';
                } else {
                    hexBytes.push('--');
                    ascii += ' ';
                }
            }

            lines.push(`${Util.toHexWord(rowStart)}: ${hexBytes.join(' ')} ${ascii}`);
        }

        return lines.join('\n');
    }
}
