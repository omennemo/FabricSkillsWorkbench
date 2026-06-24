import { CssBaseline, ThemeProvider } from "@mui/material";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AppLayout } from "./components/AppLayout";
import { WorkbenchProvider, useWorkbench } from "./context/WorkbenchContext";
import { MedallionWizardPage } from "./pages/MedallionWizardPage";
import { RunPage } from "./pages/RunPage";
import { SetupPage } from "./pages/SetupPage";
import { ImplementationPage } from "./pages/ImplementationPage";
import { createFabricTheme } from "./theme/fabricTheme";

const queryClient = new QueryClient();

function ThemedApp() {
  const { colorMode } = useWorkbench();
  const theme = createFabricTheme(colorMode);

  return (
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <BrowserRouter>
        <AppLayout>
          <Routes>
            <Route path="/" element={<MedallionWizardPage />} />
            <Route path="/runs/:id" element={<RunPage />} />
            <Route path="/runs/:id/setup" element={<SetupPage />} />
            <Route path="/runs/:id/implementation" element={<ImplementationPage />} />
          </Routes>
        </AppLayout>
      </BrowserRouter>
    </ThemeProvider>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <WorkbenchProvider>
        <ThemedApp />
      </WorkbenchProvider>
    </QueryClientProvider>
  );
}
