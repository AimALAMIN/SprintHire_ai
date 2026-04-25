"use client";

import { useState } from "react";
import Editor from "@monaco-editor/react";
import { Play, RotateCcw, AlertCircle, CheckCircle2 } from "lucide-react";
import { executeCode, RunCodeResponse } from "@/services/codeRunner";

interface LiveCodingEditorProps {
  onComplete?: (code: string, language: string) => void;
}

const STARTER_CODE: Record<string, string> = {
  python: `def solve():
    # Write your solution here
    print("Hello, SprintHire!")
    pass

if __name__ == "__main__":
    solve()`,
  javascript: `function solve() {
    // Write your solution here
    console.log("Hello, SprintHire!");
}

solve();`,
  cpp: `#include <iostream>
using namespace std;

int main() {
    // Write your solution here
    cout << "Hello, SprintHire!" << endl;
    return 0;
}`,
  java: `public class Main {
    public static void main(String[] args) {
        // Write your solution here
        System.out.println("Hello, SprintHire!");
    }
}`
};

export default function LiveCodingEditor({ onComplete }: LiveCodingEditorProps) {
  const [language, setLanguage] = useState("python");
  const [code, setCode] = useState(STARTER_CODE["python"]);
  const [output, setOutput] = useState<string>("");
  const [isRunning, setIsRunning] = useState(false);

  const handleLanguageChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    const lang = e.target.value;
    setLanguage(lang);
    setCode(STARTER_CODE[lang] || "");
    setOutput("");
  };

  const handleReset = () => {
    setCode(STARTER_CODE[language] || "");
    setOutput("");
  };

  const handleRun = async () => {
    setIsRunning(true);
    setOutput("Executing code...");
    try {
      const res = await executeCode(language, code);
      if (res.compile && res.compile.code !== 0) {
        setOutput(`Compilation Error:\n${res.compile.stderr}`);
      } else if (res.run.code !== 0) {
        setOutput(`Runtime Error:\n${res.run.stderr}\n${res.run.stdout}`);
      } else {
        setOutput(res.run.stdout || "Execution finished. No output.");
      }
    } catch (err: any) {
      setOutput(`Error: ${err.message}`);
    } finally {
      setIsRunning(false);
    }
  };

  const handleSubmit = () => {
    if(onComplete) {
      onComplete(code, language);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#1e1e1e] rounded-2xl overflow-hidden border border-white/10 shadow-2xl">
      {/* Header toolbar */}
      <div className="flex items-center justify-between px-4 py-3 bg-[#252526] border-b border-white/5">
        <div className="flex items-center gap-3">
          <select 
            value={language} 
            onChange={handleLanguageChange}
            className="bg-[#3c3c3c] text-white text-sm font-medium px-3 py-1.5 rounded outline-none border border-white/10 focus:border-indigo-500"
          >
            <option value="python">Python 3</option>
            <option value="javascript">JavaScript (Node)</option>
            <option value="cpp">C++ (GCC)</option>
            <option value="java">Java</option>
          </select>
          <button 
            onClick={handleReset}
            className="text-slate-400 hover:text-white transition-colors p-1"
            title="Reset to starter code"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>

        <div className="flex items-center gap-3">
          <button 
            onClick={handleRun}
            disabled={isRunning}
            className="flex items-center gap-2 bg-slate-700 hover:bg-slate-600 disabled:opacity-50 text-white text-sm font-bold px-4 py-1.5 rounded transition-colors"
          >
            {isRunning ? (
              <span className="w-4 h-4 rounded-full border-2 border-white/20 border-t-white animate-spin"></span>
            ) : (
              <Play className="w-4 h-4" />
            )}
            Run Code
          </button>
          
          <button 
            onClick={handleSubmit}
            className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-500 text-white text-sm font-bold px-4 py-1.5 rounded transition-colors"
          >
            <CheckCircle2 className="w-4 h-4" />
            Submit
          </button>
        </div>
      </div>

      {/* Editor Area */}
      <div className="flex-1 relative">
        <Editor
          height="100%"
          language={language === "cpp" ? "cpp" : language}
          theme="vs-dark"
          value={code}
          onChange={(val) => setCode(val || "")}
          options={{
            minimap: { enabled: false },
            fontSize: 14,
            fontFamily: "monospace",
            lineHeight: 24,
            padding: { top: 16, bottom: 16 },
            scrollBeyondLastLine: false,
          }}
        />
      </div>

      {/* Terminal Output */}
      <div className="h-48 bg-[#000000] border-t border-white/10 p-4 font-mono text-sm overflow-auto text-slate-300">
        <div className="text-slate-500 mb-2 uppercase text-[10px] tracking-widest font-bold">Terminal Output</div>
        <pre className="whitespace-pre-wrap">{output || "Run your code to see output here..."}</pre>
      </div>
    </div>
  );
}
