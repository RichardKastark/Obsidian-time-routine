import { Plugin, MarkdownPostProcessorContext, Notice, moment } from 'obsidian';

interface RoutineItem {
    name: string;
    timeInSeconds: number | null; // null means it's a category/header
    description?: string;
    actualSecondsElapsed: number;
    completed: boolean;
    skipped: boolean;
}

interface Routine {
    name: string;
    path: string;
    timeFormat: string;
    description?: string;
    items: RoutineItem[];
}

export default class RoutineTimerPlugin extends Plugin {
    async onload() {
        console.log('Loading Obsidian Routine Timer plugin');

        this.registerMarkdownCodeBlockProcessor('routines-timer', (source, el, ctx) => {
            this.processRoutineBlock(source, el, ctx);
        });
    }

    onunload() {
        console.log('Unloading Obsidian Routine Timer plugin');
    }

    processRoutineBlock(source: string, el: HTMLElement, ctx: MarkdownPostProcessorContext) {
        try {
            const routine = this.parseRoutine(source);
            this.renderIdleUI(el, routine);
        } catch (error: any) {
            el.createEl('div', { text: `Error parsing routine: ${error.message}`, cls: 'has-error' });
        }
    }

    parseRoutine(source: string): Routine {
        const lines = source.split('\n');
        const routine: Routine = {
            name: 'Unnamed Routine',
            path: '',
            timeFormat: 'PARENT',
            items: []
        };

        let inItems = false;

        for (const line of lines) {
            const trimmedLine = line.trim();
            if (!trimmedLine) continue;

            if (!inItems && trimmedLine.startsWith('NAME:')) {
                routine.name = trimmedLine.replace('NAME:', '').trim();
            } else if (!inItems && trimmedLine.startsWith('PATH:')) {
                routine.path = trimmedLine.replace('PATH:', '').trim();
            } else if (!inItems && (trimmedLine.startsWith('FORMAT_TIME:') || trimmedLine.startsWith('TIME_FORMAT:'))) {
                routine.timeFormat = trimmedLine.split(':')[1].trim();
            } else if (!inItems && trimmedLine.startsWith('DESCRIPTION:')) {
                routine.description = trimmedLine.replace('DESCRIPTION:', '').trim();
            } else {
                inItems = true;
                
                let name = trimmedLine;
                let timeInSeconds: number | null = null;
                
                if (routine.timeFormat === 'LINES') {
                    const match = trimmedLine.match(/(.*) - (.*)/);
                    if (match) {
                        name = match[1].trim();
                        timeInSeconds = this.parseTime(match[2].trim());
                    } else if (trimmedLine.toLowerCase().endsWith('- none') || trimmedLine.toLowerCase().endsWith('none')) {
                         const matchNone = trimmedLine.match(/(.*?)(?:\s*-\s*none)?$/i);
                         if(matchNone && matchNone[1]) name = matchNone[1].trim();
                         timeInSeconds = null;
                    } else {
                        name = trimmedLine;
                        timeInSeconds = null;
                    }
                } else {
                     const match = trimmedLine.match(/(.*?)\s*\((.*?)\)$/);
                     if (match) {
                         name = match[1].trim();
                         timeInSeconds = this.parseTime(match[2].trim());
                     } else {
                        name = trimmedLine;
                        timeInSeconds = null;
                     }
                }

                routine.items.push({
                    name: name,
                    timeInSeconds: timeInSeconds,
                    actualSecondsElapsed: 0,
                    completed: false,
                    skipped: false
                });
            }
        }

        return routine;
    }

    parseTime(timeStr: string): number | null {
        timeStr = timeStr.toLowerCase().trim();
        if (timeStr === 'none') return null;

        if (timeStr.includes(':')) {
            const parts = timeStr.split(' ')[0].split(':');
            if (parts.length === 2) {
                return parseInt(parts[0]) * 60 + parseInt(parts[1]);
            }
        }

        const match = timeStr.match(/(\d+)\s*(min|m|seg|sec|s)/);
        if (match) {
            const val = parseInt(match[1]);
            const unit = match[2];
            if (unit.startsWith('m')) {
                return val * 60;
            } else if (unit.startsWith('s')) {
                return val;
            }
        }
        
        return null;
    }

    formatTime(secs: number): string {
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
    }

    formatTotalTime(secs: number): string {
        const m = Math.floor(secs / 60);
        const s = secs % 60;
        if (m > 99) {
            const h = Math.floor(m / 60);
            const remM = m % 60;
            return `${h.toString().padStart(2, '0')}:${remM.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
        }
        return `${m} min`;
    }

    async ensureFolderExists(folderPath: string) {
        if (folderPath === '' || folderPath === '/') return;
        const adapter = this.app.vault.adapter;
        if (!(await adapter.exists(folderPath))) {
            const parent = folderPath.substring(0, folderPath.lastIndexOf('/'));
            if (parent) await this.ensureFolderExists(parent);
            await this.app.vault.createFolder(folderPath);
        }
    }

    renderIdleUI(el: HTMLElement, routine: Routine) {
        el.empty();
        const container = el.createDiv({ cls: 'routine-timer-container' });
        
        const header = container.createDiv({ cls: 'routine-timer-header' });
        header.createDiv({ text: routine.name, cls: 'routine-timer-title' });
        if (routine.description) {
            header.createDiv({ text: routine.description, cls: 'routine-timer-description' });
        }

        let totalSeconds = 0;
        routine.items.forEach(i => {
            if(i.timeInSeconds !== null) totalSeconds += i.timeInSeconds;
        });
        
        const totalTimeStr = this.formatTotalTime(totalSeconds);
        container.createDiv({ text: totalTimeStr, cls: 'routine-timer-total' });

        const playBtn = container.createEl('button', { cls: 'routine-timer-play-btn', text: '▶' });
        
        playBtn.addEventListener('click', () => {
            this.renderActiveUI(el, routine);
        });
    }

    renderActiveUI(el: HTMLElement, routine: Routine) {
        el.empty();
        const container = el.createDiv({ cls: 'routine-timer-container' });
        
        let currentItemIndex = 0;
        
        while(currentItemIndex < routine.items.length && routine.items[currentItemIndex].timeInSeconds === null) {
            currentItemIndex++;
        }

        if (currentItemIndex >= routine.items.length) {
            container.createDiv({text: "No timeable tasks found in this routine."});
            const backBtn = container.createEl('button', { text: 'Back' });
            backBtn.onclick = () => this.renderIdleUI(el, routine);
            return;
        }

        let isRunning = true;
        
        let totalSecondsElapsed = 0;
        routine.items.forEach(i => totalSecondsElapsed += i.actualSecondsElapsed);

        let interval: number | null = null;

        const header = container.createDiv({ cls: 'routine-active-header' });
        const stopBtn = header.createDiv({ cls: 'routine-active-stop-btn' });
        stopBtn.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg> Stop`;
        const totalTimeEl = header.createDiv({ text: '00:00', cls: 'routine-active-total-time' });

        const scheduledEl = container.createDiv({ cls: 'routine-active-scheduled', text: '' });
        const taskNameEl = container.createDiv({ cls: 'routine-active-task-name' });
        
        const progressContainer = container.createDiv({ cls: 'routine-active-progress-container' });
        const progressBar = progressContainer.createDiv({ cls: 'routine-active-progress-bar' });

        const timerEl = container.createDiv({ cls: 'routine-active-timer' });
        const upNextEl = container.createDiv({ cls: 'routine-active-up-next', text: '' });

        const controls = container.createDiv({ cls: 'routine-active-controls' });
        const prevBtn = controls.createEl('button', { cls: 'routine-btn', text: '⏮' });
        const pauseBtn = controls.createEl('button', { cls: 'routine-btn', text: '⏸' });
        const nextBtn = controls.createEl('button', { cls: 'routine-btn routine-btn-primary', text: '✓' });
        const skipBtn = controls.createEl('button', { cls: 'routine-btn routine-btn-skip', text: '⏭' });

        const updateUI = () => {
            const currentTask = routine.items[currentItemIndex];
            
            if (currentTask.timeInSeconds !== null) {
                const scheduledMin = Math.round(currentTask.timeInSeconds / 60);
                scheduledEl.setText(`${scheduledMin} min. scheduled`);
                
                let percentage = (currentTask.actualSecondsElapsed / currentTask.timeInSeconds) * 100;
                if (percentage > 100) percentage = 100;
                progressBar.style.width = `${percentage}%`;
            } else {
                scheduledEl.setText(`No time scheduled`);
                progressBar.style.width = `0%`;
            }

            taskNameEl.setText(currentTask.name);
            timerEl.setText(this.formatTime(currentTask.actualSecondsElapsed));
            totalTimeEl.setText(this.formatTime(totalSecondsElapsed));

            let nextIndex = currentItemIndex + 1;
            while(nextIndex < routine.items.length && routine.items[nextIndex].timeInSeconds === null) {
                nextIndex++;
            }
            if (nextIndex < routine.items.length) {
                upNextEl.setText(`Up next: ${routine.items[nextIndex].name}`);
            } else {
                upNextEl.setText(`Up next: Finish`);
            }

            prevBtn.style.visibility = currentItemIndex > 0 ? 'visible' : 'hidden';
            pauseBtn.setText(isRunning ? '⏸' : '▶');
        };

        const tick = () => {
            if (isRunning) {
                routine.items[currentItemIndex].actualSecondsElapsed++;
                totalSecondsElapsed++;
                updateUI();
            }
        };

        interval = window.setInterval(tick, 1000) as unknown as number;

        const finishRoutine = async () => {
            if(interval) window.clearInterval(interval);
            
            if (!routine.path) {
                new Notice("Routine finished! No PATH specified to save data.");
                this.renderIdleUI(el, routine);
                return;
            }

            try {
                const dataToSave = {
                    date: moment().format("YYYY-MM-DD HH:mm:ss"),
                    routine: routine.name,
                    total_estimated_sec: routine.items.reduce((acc, curr) => acc + (curr.timeInSeconds || 0), 0),
                    total_actual_sec: totalSecondsElapsed,
                    tasks: routine.items.filter(i => i.timeInSeconds !== null).map(i => ({
                        name: i.name,
                        estimated_sec: i.timeInSeconds,
                        actual_sec: i.actualSecondsElapsed,
                        skipped: i.skipped
                    }))
                };

                const fileAdapter = this.app.vault.adapter;
                let existingData: any[] = [];
                
                if (await fileAdapter.exists(routine.path)) {
                    const content = await fileAdapter.read(routine.path);
                    try {
                        const parsed = JSON.parse(content);
                        if (Array.isArray(parsed)) {
                            existingData = parsed;
                        } else {
                            existingData = [parsed];
                        }
                    } catch(e) {
                        console.error("Existing file is not valid JSON, overriding or appending carefully", e);
                    }
                } else {
                    const folderPath = routine.path.substring(0, routine.path.lastIndexOf('/'));
                    await this.ensureFolderExists(folderPath);
                }

                existingData.push(dataToSave);
                await fileAdapter.write(routine.path, JSON.stringify(existingData, null, 2));
                new Notice(`Routine saved to ${routine.path}`);

            } catch(e: any) {
                new Notice(`Failed to save routine data: ${e.message}`);
                console.error(e);
            }

            new Notice(`Routine finished! Total time: ${this.formatTime(totalSecondsElapsed)}`);
            // Reset routine data for next run
            routine.items.forEach(i => {
                i.actualSecondsElapsed = 0;
                i.skipped = false;
                i.completed = false;
            });
            this.renderIdleUI(el, routine);
        };

        const goNext = (skipped: boolean) => {
            routine.items[currentItemIndex].completed = !skipped;
            routine.items[currentItemIndex].skipped = skipped;

            let nextIndex = currentItemIndex + 1;
            while(nextIndex < routine.items.length && routine.items[nextIndex].timeInSeconds === null) {
                nextIndex++;
            }
            
            if (nextIndex < routine.items.length) {
                currentItemIndex = nextIndex;
                updateUI();
            } else {
                finishRoutine();
            }
        };

        const prevTask = () => {
             let prevIndex = currentItemIndex - 1;
             while(prevIndex >= 0 && routine.items[prevIndex].timeInSeconds === null) {
                 prevIndex--;
             }
             if (prevIndex >= 0) {
                 currentItemIndex = prevIndex;
                 updateUI();
             }
        };

        stopBtn.onclick = () => {
            if(interval) window.clearInterval(interval);
            // Reset state if stopped prematurely
            routine.items.forEach(i => {
                i.actualSecondsElapsed = 0;
                i.skipped = false;
                i.completed = false;
            });
            this.renderIdleUI(el, routine);
        };
        
        pauseBtn.onclick = () => { isRunning = !isRunning; updateUI(); };
        nextBtn.onclick = () => goNext(false);
        skipBtn.onclick = () => goNext(true);
        prevBtn.onclick = prevTask;

        updateUI();
    }
}
