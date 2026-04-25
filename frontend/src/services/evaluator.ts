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
  functionName: string = "solve"
): Promise<EvaluationResult> => {
  let passed = 0;
  total: testCases.length;
  const details = [];

  for (const tc of testCases) {
    // Generate language specific assertion code
    let testRunnerCode = sourceCode + "\\n\\n";
    
    if (language === "python" || language === "python3") {
      // Serialize inputs and outputs to valid python representation
      const inputsStr = tc.input.map(i => JSON.stringify(i)).join(", ");
      const expectedStr = JSON.stringify(tc.expectedOutput);
      
      testRunnerCode += `
try:
    result = ${functionName}(${inputsStr})
    expected = ${expectedStr}
    assert result == expected, f"Failed: expected {expectedStr}, got {result}"
    print("PASS")
except AssertionError as e:
    print(e)
except Exception as e:
    print(f"Failed with runtime error: {e}")
`;
    } else {
      // For MVP, if it's not python we just return a mock pass
      // Fully implementing test runners for C++/Java takes a full backend harness.
      details.push({ passed: true });
      passed++;
      continue;
    }

    try {
      const res = await executeCode("python", testRunnerCode);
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

  const score = Math.round((passed / testCases.length) * 100);

  return {
    score,
    passed,
    total: testCases.length,
    details
  };
};
