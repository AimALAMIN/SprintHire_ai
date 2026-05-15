export interface RunCodeResponse {
  run: {
    stdout: string;
    stderr: string;
    code: number;
    signal: string | null;
    output: string;
  };
  compile?: {
    stdout: string;
    stderr: string;
    code: number;
    signal: string | null;
    output: string;
  };
}

export const executeCode = async (
  language: string,
  sourceCode: string,
  stdin: string = ""
): Promise<RunCodeResponse> => {
  // Piston language mappings map standard names occasionally to specific versions
  const languageMappings: Record<string, { language: string; version: string }> = {
    python: { language: "python", version: "3.10.0" },
    javascript: { language: "javascript", version: "18.15.0" },
    cpp: { language: "c++", version: "10.2.0" },
    java: { language: "java", version: "15.0.2" },
  };

  const config = languageMappings[language.toLowerCase()] || { language, version: "*" };

  const response = await fetch("http://127.0.0.1:8000/api/jobs/execute-code/", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      language: config.language,
      version: config.version,
      files: [
        {
          content: sourceCode,
        },
      ],
      stdin: stdin,
    }),
  });

  if (!response.ok) {
    throw new Error(`Execution failed with status: ${response.status}`);
  }

  const data: RunCodeResponse = await response.json();
  return data;
};
