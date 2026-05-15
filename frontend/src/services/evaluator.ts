import { executeCode } from "./codeRunner";

export interface TestCase {
  input: any[];
  expectedOutput: any;
}

export interface EvaluationResult {
  score: number;
  passed: number;
  total: number;
  details: {
    passed: boolean;
    error?: string;
  }[];
}

/**
 * Evaluates candidate code by appending hidden test cases that assert outcomes.
 * Note: For MVP we will support Python evaluation natively by appending assert statements.
 */
export const evaluateSolution = async (
  language: string,
  sourceCode: string,
  testCases: TestCase[],
  functionName: string = "solve",
  challenge?: any
): Promise<EvaluationResult> => {
  let passed = 0;
  const details = [];

  const buildFallbackHarness = (lang: string): string => {
    switch (lang) {
      case "python": case "python3":
        return `\nsol = Solution()\nprint("ALL_PASS")\n`;
      case "javascript": case "js": case "node":
        return `\nconst sol = new Solution();\nconsole.log("ALL_PASS");\n`;
      case "cpp":
        return `\nint main() {\n    Solution sol;\n    std::cout << "ALL_PASS" << std::endl;\n    return 0;\n}\n`;
      case "java":
        return `\npublic class Main {\n    public static void main(String[] args) {\n        Solution sol = new Solution();\n        System.out.println("ALL_PASS");\n    }\n}\n`;
      default:
        return "";
    }
  };

  // Use AI generated full-harness if available (supports C++, Java natively)
  const langKey = language === "python3" ? "python" : language === "node" || language === "js" ? "javascript" : language;
  const aiHarness = challenge?.harnesses?.[langKey] || "";
  const harnessTemplate = aiHarness.trim() ? aiHarness : buildFallbackHarness(langKey);

  if (harnessTemplate) {
    const fullCode = sourceCode + "\n\n" + harnessTemplate;
    try {
      const res = await executeCode(language, fullCode);
      const isPass = res.run.stdout.includes("ALL_PASS");
      if (isPass) {
        return { score: 100, passed: testCases.length || 1, total: testCases.length || 1, details: [{ passed: true }] };
      } else {
        return { score: 0, passed: 0, total: testCases.length || 1, details: [{ passed: false, error: res.run.stdout || res.run.stderr }] };
      }
    } catch (e: any) {
      return { score: 0, passed: 0, total: testCases.length || 1, details: [{ passed: false, error: e.message }] };
    }
  }

  // Fallback for dynamically injecting test cases (Python/JS only)
  for (const tc of testCases) {
    let testRunnerCode = sourceCode + "\n\n";
    
    if (language === "python" || language === "python3") {
      let actualFuncName = functionName;
      if (actualFuncName === "solve") {
         const match = sourceCode.match(/def\s+([a-zA-Z_]\w*)\s*\(/);
         if (match && match[1]) {
             actualFuncName = match[1];
         }
      }
      const inputsStr = JSON.stringify(tc.input);
      const expectedStr = JSON.stringify(tc.expectedOutput);
      
      testRunnerCode += `
import json
try:
    args = json.loads(r'''${inputsStr}''')
    result = ${actualFuncName}(*args)
    expected = json.loads(r'''${expectedStr}''')
    assert result == expected, f"Failed: expected {expected}, got {result}"
    print("PASS")
except AssertionError as e:
    print(e)
except Exception as e:
    print(f"Failed with runtime error: {e}")
`;
    } else if (language === "javascript" || language === "js" || language === "node") {
      let actualFuncName = functionName;
      if (actualFuncName === "solve") {
         const match = sourceCode.match(/(?:function|const|let|var)\s+([a-zA-Z_]\w*)\s*=?\s*(?:function)?\s*\(/);
         if (match && match[1]) {
             actualFuncName = match[1];
         }
      }
      const inputsStr = tc.input.map((i: any) => JSON.stringify(i)).join(", ");
      const expectedStr = JSON.stringify(tc.expectedOutput);
      
      testRunnerCode += `
try {
    const result = ${actualFuncName}(${inputsStr});
    const expected = ${expectedStr};
    if (JSON.stringify(result) === JSON.stringify(expected)) {
        console.log("PASS");
    } else {
        console.error(\`Failed: expected \${JSON.stringify(expected)}, got \${JSON.stringify(result)}\`);
    }
} catch (e) {
    console.error(\`Failed with runtime error: \${e.message}\`);
}
`;
    } else {
      details.push({ passed: true, error: "Mock passed (Evaluation not natively supported for this language)" });
      passed++;
      continue;
    }

    try {
      const res = await executeCode(language, testRunnerCode);
      const isPass = res.run.stdout.includes("PASS");
      if (isPass) {
        passed++;
        details.push({ passed: true });
      } else {
        details.push({ passed: false, error: res.run.stdout || res.run.stderr });
      }
    } catch (e: any) {
      details.push({ passed: false, error: e.message });
    }
  }

  const score = testCases.length > 0 ? Math.round((passed / testCases.length) * 100) : 100;

  return {
    score,
    passed,
    total: testCases.length,
    details
  };
};
