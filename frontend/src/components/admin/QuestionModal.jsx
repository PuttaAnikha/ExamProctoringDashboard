import React, { useState, useEffect } from "react";
import { MdOutlineClose, MdOutlineAddCircleOutline, MdOutlineRemoveCircleOutline } from "react-icons/md";

const QuestionModal = ({ isOpen, onClose, onSave, initialData }) => {
    const [questionText, setQuestionText] = useState("");
    const [difficulty, setDifficulty] = useState("easy");
    const [marks, setMarks] = useState(1);
    const [type, setType] = useState("mcq"); // "mcq" or "coding"
    const [options, setOptions] = useState(["", ""]);
    const [correctAnswer, setCorrectAnswer] = useState("");
    const [codeTemplate, setCodeTemplate] = useState("");
    const [testCases, setTestCases] = useState([{ input: "", output: "" }]);
    const [error, setError] = useState("");

    useEffect(() => {
        if (initialData) {
            setQuestionText(initialData.questionText || "");
            setDifficulty(initialData.difficulty || "easy");
            setMarks(initialData.marks || 1);
            setType(initialData.type || "mcq");
            setOptions(initialData.options || ["", ""]);
            setCorrectAnswer(initialData.correctAnswer || "");
            setCodeTemplate(initialData.codeTemplate || "");
            setTestCases(initialData.testCases && initialData.testCases.length > 0 ? initialData.testCases : [{ input: "", output: "" }]);
        } else {
            setQuestionText("");
            setDifficulty("easy");
            setMarks(1);
            setType("mcq");
            setOptions(["", "", "", ""]); // Default 4 options for new questions
            setCorrectAnswer("");
            setCodeTemplate("");
            setTestCases([{ input: "", output: "" }]);
        }
        setError("");
    }, [initialData, isOpen]);

    if (!isOpen) return null;

    const handleOptionChange = (index, value) => {
        const updated = [...options];
        updated[index] = value;
        setOptions(updated);
    };

    const addOptionField = () => {
        setOptions([...options, ""]);
    };

    const removeOptionField = (index) => {
        if (options.length <= 2) {
            setError("At least 2 options are required.");
            return;
        }
        const updated = options.filter((_, idx) => idx !== index);
        setOptions(updated);
        // Reset correct answer if it was the removed option
        if (correctAnswer === options[index]) {
            setCorrectAnswer("");
        }
    };

    const handleSubmit = (e) => {
        e.preventDefault();
        setError("");

        if (!questionText.trim()) {
            setError("Question text is required.");
            return;
        }

        if (type === "coding") {
            const cleanTCs = testCases.map(tc => ({
                input: tc.input.trim(),
                output: tc.output.trim()
            }));

            if (cleanTCs.some(tc => !tc.output)) {
                setError("All test cases must specify an Expected Output.");
                return;
            }

            onSave({
                questionText: questionText.trim(),
                difficulty,
                marks: Number(marks),
                type,
                codeTemplate: codeTemplate.trim(),
                testCases: cleanTCs
            });
        } else {
            // Clean options: remove empty option values
            const cleanOptions = options.map(o => o.trim()).filter(o => o !== "");
            if (cleanOptions.length < 2) {
                setError("At least 2 non-empty options are required.");
                return;
            }

            if (!correctAnswer || !cleanOptions.includes(correctAnswer.trim())) {
                setError("You must select a valid correct answer from the options.");
                return;
            }

            onSave({
                questionText: questionText.trim(),
                difficulty,
                marks: Number(marks),
                type,
                options: cleanOptions,
                correctAnswer: correctAnswer.trim()
            });
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm">
            <div className="glass w-full max-w-lg rounded-2xl shadow-2xl relative overflow-hidden border border-white/5 flex flex-col max-h-[90vh]">
                {/* Header */}
                <div className="p-5 border-b border-white/5 flex items-center justify-between">
                    <h3 className="font-bold text-white text-sm">
                        {initialData ? "Modify Question" : "Create New Question"}
                    </h3>
                    <button onClick={onClose} className="text-slate-400 hover:text-white transition-all">
                        <MdOutlineClose className="text-lg" />
                    </button>
                </div>

                {/* Body Form */}
                <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 flex-1">
                    {error && (
                        <div className="bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded-xl p-3 leading-relaxed">
                            {error}
                        </div>
                    )}

                    <div>
                        <label className="block text-slate-400 text-[10px] uppercase font-semibold tracking-wider mb-1.5">Question Text</label>
                        <textarea
                            rows={3}
                            placeholder="Write the question prompt here..."
                            value={questionText}
                            onChange={(e) => setQuestionText(e.target.value)}
                            required
                            className="w-full px-3.5 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-xs text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-all resize-none"
                        />
                    </div>

                    <div className="grid grid-cols-3 gap-4">
                        <div className="col-span-1">
                            <label className="block text-slate-400 text-[10px] uppercase font-semibold tracking-wider mb-1.5">Question Type</label>
                            <select
                                value={type}
                                onChange={(e) => setType(e.target.value)}
                                className="w-full px-3 py-2 bg-slate-900/60 border border-white/5 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500 transition-all"
                            >
                                <option value="mcq">MCQ</option>
                                <option value="coding">Coding</option>
                            </select>
                        </div>
                        <div className="col-span-1">
                            <label className="block text-slate-400 text-[10px] uppercase font-semibold tracking-wider mb-1.5">Difficulty</label>
                            <select
                                value={difficulty}
                                onChange={(e) => setDifficulty(e.target.value)}
                                className="w-full px-3 py-2 bg-slate-900/60 border border-white/5 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500 transition-all"
                            >
                                <option value="easy">Easy</option>
                                <option value="medium">Medium</option>
                                <option value="hard">Hard</option>
                            </select>
                        </div>
                        <div className="col-span-1">
                            <label className="block text-slate-400 text-[10px] uppercase font-semibold tracking-wider mb-1.5">Score Marks</label>
                            <input
                                type="number"
                                min={1}
                                value={marks}
                                onChange={(e) => setMarks(e.target.value)}
                                required
                                className="w-full px-3 py-2 bg-slate-900/60 border border-white/5 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500 transition-all"
                            />
                        </div>
                    </div>

                    {/* Conditional render based on type */}
                    {type === "coding" ? (
                        <div className="space-y-4">
                            {/* Starter Code template */}
                            <div>
                                <label className="block text-slate-400 text-[10px] uppercase font-semibold tracking-wider mb-1.5">
                                    Starter Code Template (Optional)
                                </label>
                                <textarea
                                    rows={3}
                                    placeholder={`// Starter code stub:\nfunction solution(input) {\n  return input;\n}`}
                                    value={codeTemplate}
                                    onChange={(e) => setCodeTemplate(e.target.value)}
                                    className="w-full px-3.5 py-2.5 bg-slate-900/60 border border-white/5 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-all resize-none font-mono"
                                />
                            </div>

                            {/* Dynamic test cases */}
                            <div className="space-y-3">
                                <div className="flex items-center justify-between">
                                    <label className="block text-slate-400 text-[10px] uppercase font-semibold tracking-wider">Evaluation Test Cases</label>
                                    <button
                                        type="button"
                                        onClick={() => setTestCases([...testCases, { input: "", output: "" }])}
                                        className="text-indigo-400 hover:text-indigo-300 font-bold text-[10px] uppercase flex items-center gap-1"
                                    >
                                        <MdOutlineAddCircleOutline className="text-sm" /> Add Test Case
                                    </button>
                                </div>

                                <div className="space-y-2.5 max-h-[200px] overflow-y-auto pr-1">
                                    {testCases.map((tc, tcIdx) => (
                                        <div key={tcIdx} className="bg-slate-900/35 border border-white/5 p-3.5 rounded-xl space-y-2 relative">
                                            <div className="flex justify-between items-center text-[8px] uppercase tracking-wider font-extrabold text-slate-500">
                                                <span>Test Case {tcIdx + 1}</span>
                                                {testCases.length > 1 && (
                                                    <button
                                                        type="button"
                                                        onClick={() => setTestCases(testCases.filter((_, idx) => idx !== tcIdx))}
                                                        className="text-rose-455 hover:text-rose-400 transition-all font-bold uppercase flex items-center gap-0.5"
                                                    >
                                                        <MdOutlineRemoveCircleOutline className="text-xs" /> Remove
                                                    </button>
                                                )}
                                            </div>

                                            <div className="grid grid-cols-2 gap-3">
                                                <div>
                                                    <label className="block text-slate-500 text-[8px] uppercase font-bold tracking-wider mb-1">Standard Input</label>
                                                    <textarea
                                                        rows={2}
                                                        placeholder={"e.g. 5\n10"}
                                                        value={tc.input}
                                                        onChange={(e) => {
                                                            const updated = [...testCases];
                                                            updated[tcIdx].input = e.target.value;
                                                            setTestCases(updated);
                                                        }}
                                                        className="w-full px-2.5 py-1.5 bg-slate-950/60 border border-white/5 rounded-lg text-xs text-white placeholder-slate-700 focus:outline-none focus:border-indigo-500 font-mono resize-y"
                                                    />
                                                </div>
                                                <div>
                                                    <label className="block text-slate-500 text-[8px] uppercase font-bold tracking-wider mb-1">Expected Output</label>
                                                    <textarea
                                                        rows={2}
                                                        placeholder={"e.g. 15"}
                                                        value={tc.output}
                                                        onChange={(e) => {
                                                            const updated = [...testCases];
                                                            updated[tcIdx].output = e.target.value;
                                                            setTestCases(updated);
                                                        }}
                                                        required
                                                        className="w-full px-2.5 py-1.5 bg-slate-950/60 border border-white/5 rounded-lg text-xs text-white placeholder-slate-700 focus:outline-none focus:border-indigo-500 font-mono resize-y"
                                                    />
                                                </div>
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-4">
                            {/* Options list */}
                            <div className="space-y-2.5">
                                <div className="flex items-center justify-between">
                                    <label className="block text-slate-400 text-[10px] uppercase font-semibold tracking-wider">Answer Choices</label>
                                    <button
                                        type="button"
                                        onClick={addOptionField}
                                        className="text-indigo-400 hover:text-indigo-300 font-bold text-[10px] uppercase flex items-center gap-1"
                                    >
                                        <MdOutlineAddCircleOutline className="text-sm" /> Add Choice
                                    </button>
                                </div>

                                {options.map((option, idx) => (
                                    <div key={idx} className="flex items-center gap-2">
                                        <span className="text-xs text-slate-500 font-semibold w-5">{String.fromCharCode(65 + idx)}.</span>
                                        <input
                                            type="text"
                                            placeholder={`Choice option ${idx + 1}`}
                                            value={option}
                                            onChange={(e) => handleOptionChange(idx, e.target.value)}
                                            required
                                            className="flex-1 px-3 py-2 bg-slate-900/60 border border-white/5 rounded-xl text-xs text-white placeholder-slate-600 focus:outline-none focus:border-indigo-500 transition-all"
                                        />
                                        <button
                                            type="button"
                                            onClick={() => removeOptionField(idx)}
                                            className="text-red-400 hover:text-red-300 p-1 transition-all"
                                        >
                                            <MdOutlineRemoveCircleOutline className="text-base" />
                                        </button>
                                    </div>
                                ))}
                            </div>

                            {/* Correct answer dropdown */}
                            <div>
                                <label className="block text-slate-400 text-[10px] uppercase font-semibold tracking-wider mb-1.5">Designated Correct Answer</label>
                                <select
                                    value={correctAnswer}
                                    onChange={(e) => setCorrectAnswer(e.target.value)}
                                    required
                                    className="w-full px-3 py-2 bg-slate-900/60 border border-white/5 rounded-xl text-xs text-white focus:outline-none focus:border-indigo-500 transition-all"
                                >
                                    <option value="">-- Choose Option --</option>
                                    {options
                                        .map(o => o.trim())
                                        .filter(o => o !== "")
                                        .map((opt, i) => (
                                            <option key={i} value={opt}>
                                                {opt}
                                            </option>
                                        ))
                                    }
                                </select>
                            </div>
                        </div>
                    )}

                    {/* Footer buttons */}
                    <div className="flex items-center justify-end gap-3 pt-4 border-t border-white/5">
                        <button
                            type="button"
                            onClick={onClose}
                            className="px-4 py-2 bg-slate-800 hover:bg-slate-750 text-slate-300 rounded-xl text-xs font-semibold border border-white/5 transition-all"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-4 rounded-xl text-xs transition-all shadow-md shadow-indigo-600/10"
                        >
                            Save Question
                        </button>
                    </div>
                </form>
            </div>
        </div>
    );
};

export default QuestionModal;
