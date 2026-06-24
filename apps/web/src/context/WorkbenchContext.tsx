import { createContext, useContext, useMemo, useState, type ReactNode } from "react";
import type { RuntimeMode } from "@fabric-workbench/medallion-template";

type WorkbenchSettings = {
  runtime: RuntimeMode;
  setRuntime: (r: RuntimeMode) => void;
  colorMode: "light" | "dark";
  toggleColorMode: () => void;
  cloudRepoUrl: string;
  setCloudRepoUrl: (v: string) => void;
  cloudBranch: string;
  setCloudBranch: (v: string) => void;
  model: string;
  setModel: (v: string) => void;
};

const WorkbenchContext = createContext<WorkbenchSettings | null>(null);

export function WorkbenchProvider({ children }: { children: ReactNode }) {
  const [runtime, setRuntime] = useState<RuntimeMode>("local");
  const [colorMode, setColorMode] = useState<"light" | "dark">("light");
  const [cloudRepoUrl, setCloudRepoUrl] = useState("");
  const [cloudBranch, setCloudBranch] = useState("main");
  const [model, setModel] = useState("composer-2.5");

  const value = useMemo(
    () => ({
      runtime,
      setRuntime,
      colorMode,
      toggleColorMode: () => setColorMode((m) => (m === "light" ? "dark" : "light")),
      cloudRepoUrl,
      setCloudRepoUrl,
      cloudBranch,
      setCloudBranch,
      model,
      setModel,
    }),
    [runtime, colorMode, cloudRepoUrl, cloudBranch, model],
  );

  return (
    <WorkbenchContext.Provider value={value}>{children}</WorkbenchContext.Provider>
  );
}

export function useWorkbench() {
  const ctx = useContext(WorkbenchContext);
  if (!ctx) throw new Error("useWorkbench must be used within WorkbenchProvider");
  return ctx;
}
