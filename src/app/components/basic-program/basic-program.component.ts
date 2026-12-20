import {Component, inject, OnInit, signal} from '@angular/core';
import {TI994A} from '../../emulator/devices/ti994a';
import { BasicProgram } from './basic-program';
import { EventDispatcherService } from '../../services/event-dispatcher.service';
import { ConsoleEventType } from '../../classes/console-event';

@Component({
    selector: 'basic-program',
    templateUrl: './basic-program.component.html',
    styleUrls: ['./basic-program.component.css'],
    standalone: false
})
export class BasicProgramComponent implements OnInit {
    private readonly eventDispatcherService = inject(EventDispatcherService);

    private ti994A: TI994A;

    programText = signal('');

    ngOnInit(): void {
        this.eventDispatcherService.subscribe(event => {
            if (event.type === ConsoleEventType.READY) {
                this.ti994A = event.data;
            }
        });
    }

    loadProgram(): void {
        if (!this.ti994A) {
            return;
        }

        BasicProgram.load(
            this.ti994A.getMemory(),
            this.ti994A.getVDP(),
            [
                '10 REM TEST PROGRAM',
                '20 CALL CLEAR'
                /*
                '100 FOR I=1 TO 3',
                '110 GOSUB 150',
                '120 PRINT "I=";I',
                '130 NEXT I',
                '140 STOP',
                '150 REM SUBROUTINE',
                '160 FOR X=1 TO 2',
                '170 PRINT "X=";X',
                '180 NEXT X',
                '190 RETURN'
                */
            ]);
        
        this.dumpCode();
    }

    decode(): void {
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
            return;
        }

        const memory = this.ti994A.getMemory();
        const vdp = this.ti994A.getVDP();
        
        const lineTableTop = memory.getWord(0x8332);
        const lineTableBottom = memory.getWord(0x8330);
        const lastByteOfStatementsList = memory.getWord(0x8370);

        console.log('Line number table top: ', lineTableTop.toString(16));
        console.log('Line number table bottom: ', lineTableBottom.toString(16));
        console.log('Last byte of statements list: ', lastByteOfStatementsList.toString(16));

        console.log('Program loaded into memory. -----------------------------------------------------');
        console.log('1. LINE NUMBER TABLE');
        for (let entry = lineTableBottom; entry < lineTableTop; entry += 4) {
            const lineNumber = vdp.getWord(entry);
            const lineAddress = vdp.getWord(entry + 2);
            console.log(entry.toString(16) + ": " + lineNumber.toString(16).padStart(2, '0') + ' ' + lineAddress.toString(16) + ' ---- Line number: ' + lineNumber + ', address: ' + lineAddress.toString(16));
        }

        console.log('2. CODE');
        for (let i = lineTableTop + 1; i <= lastByteOfStatementsList; i++) {
            console.log(i.toString(16) + ': ' + vdp.getByte(i).toString(16).padStart(2, '0') + ' ---- ' + String.fromCharCode(vdp.getByte(i)));
        }
    }
}
