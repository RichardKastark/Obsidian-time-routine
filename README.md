# Obsidian Routine Timer

A step-by-step routine timer for Obsidian, designed to help with focus, task management, and ADHD by guiding you through your routines one step at a time.

Inspired by mobile apps like Routinary and other step-by-step task trackers, but built natively for your Obsidian vault. This plugin allows you to keep your data local, write routines in plain markdown, and log your execution times directly into JSON files for further analysis using tools like Dataview or Obsidian Charts.

## ✨ Features

- **Markdown-based Routines**: Define your routines simply by writing code blocks in your notes.
- **Step-by-step Execution**: Focus on one task at a time. The UI shows the current task, scheduled time, and a dynamic progress bar.
- **Time Tracking**: Keep track of the actual time spent on each task vs. your estimated scheduled time.
- **Categories/Headers**: Group your tasks under visual headers (like "Morning", "Breakfast", "Work") that the timer automatically skips.
- **Navigation Controls**: Pause, skip to the next task, or go back to the previous one. Time progress is saved as you navigate back and forth!
- **Data Export**: Saves your routine execution data (estimated vs actual times) into a `.json` file for future analysis.
- **Mobile Friendly**: The UI is responsive and works great on both desktop and the Obsidian mobile app.
- **Emoji Support**: Natively supports emojis in task names and descriptions.

## 🚀 How to Use

Create a markdown code block with the language `routines-timer` in any of your notes. 

Here is an example of a morning routine:

````markdown
```routines-timer
NAME: Morning Routine
FORMAT_TIME: LINES
PATH: Logs/Morning Routine.json
DESCRIPTION: My daily morning sequence

Wake up
Make bed - 3 min
Weigh in - 2 min
Bathroom
Brush teeth - 3 min
Skincare - 5 min
Breakfast
Prepare breakfast - 10 min
Eat - none
```
````

### Configuration Parameters

- `NAME:` The title of your routine.
- `PATH:` The location in your vault where the JSON log will be saved upon completion. (e.g., `Logs/Morning Routine.json`). If the folder doesn't exist, the plugin will create it automatically.
- `FORMAT_TIME:` Currently supports `LINES` format.
- `DESCRIPTION:` (Optional) A short description for the routine.

### Task Formatting (`LINES` format)

When using `FORMAT_TIME: LINES`, define your tasks by writing the task name, a hyphen `-`, and the estimated time.

- **Tasks with timers:** `Task Name - 3 min` (Supports `min`, `m`, `sec`, `seg`, `s`).
- **Untimed tasks:** `Task Name - none` (For quick tasks or tasks where you don't want a time limit. It will track the time, but without a progress bar).
- **Categories/Headers:** Any line without a hyphen or time is treated as a category header. The UI will show it in the summary, but the active timer will automatically skip over it.

## 📥 Installation

### From GitHub (Manual Installation)

1. Go to the [Releases](https://github.com/RichardKastark/obsidian-routine-timer/releases) page of this repository.
2. Download the `main.js`, `manifest.json`, and `styles.css` files from the latest release.
3. Open your Obsidian vault folder and navigate to `.obsidian/plugins/`.
4. Create a folder named `obsidian-routine-timer` inside the `plugins` folder.
5. Place the three downloaded files into this new folder.
6. Open Obsidian settings, go to **Community plugins**, and reload the plugin list.
7. Turn off **Safe mode** if it's on, find **Obsidian Routine Timer** in the list, and toggle it on.

## 👨‍💻 Development

If you want to contribute or build the plugin yourself:

1. Clone this repository into your `.obsidian/plugins/` folder.
2. Run `npm install` to install dependencies.
3. Run `npm run build` to compile the TypeScript to JavaScript.
4. Reload the plugin in Obsidian to see changes.

## 📝 License

MIT License. See `LICENSE` for more information.
