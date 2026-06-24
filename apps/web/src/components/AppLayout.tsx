import {
  AppBar,
  Box,
  Drawer,
  List,
  ListItemButton,
  ListItemIcon,
  ListItemText,
  Toolbar,
  Typography,
  Divider,
  useTheme,
} from "@mui/material";
import LayersIcon from "@mui/icons-material/Layers";
import AutoAwesomeIcon from "@mui/icons-material/AutoAwesome";
import { Link, useLocation } from "react-router-dom";
import { fabricBrand } from "../theme/fabricTheme";
import { PageContainer } from "./PageContainer";
import { WorkbenchToolbarControls } from "./WorkbenchToolbarControls";

const DRAWER_WIDTH = 272;

const navItems = [
  {
    label: "Medallion Architecture",
    description: "Bronze / Silver / Gold planning",
    path: "/",
    icon: <LayersIcon />,
  },
];

export function AppLayout({ children }: { children: React.ReactNode }) {
  const theme = useTheme();
  const location = useLocation();

  return (
    <Box sx={{ display: "flex", minHeight: "100vh", bgcolor: "background.default" }}>
      <AppBar
        position="fixed"
        elevation={0}
        sx={{
          width: { sm: `calc(100% - ${DRAWER_WIDTH}px)` },
          ml: { sm: `${DRAWER_WIDTH}px` },
          zIndex: theme.zIndex.drawer + 1,
        }}
      >
        <Toolbar sx={{ gap: 1, minHeight: { xs: 56, sm: 64 } }}>
          <Box
            sx={{
              width: 32,
              height: 32,
              borderRadius: 1,
              background: `linear-gradient(135deg, ${fabricBrand} 0%, #0E6B5A 100%)`,
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              mr: 0.5,
            }}
          >
            <AutoAwesomeIcon sx={{ fontSize: 18, color: "#fff" }} />
          </Box>
          <Box sx={{ flexGrow: 1, minWidth: 0 }}>
            <Typography variant="h6" sx={{ fontWeight: 600, lineHeight: 1.2 }}>
              Fabric Skills Workbench
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ display: { xs: "none", md: "block" } }}>
              Cursor Agent SDK · Microsoft Fabric skills
            </Typography>
          </Box>
          <WorkbenchToolbarControls />
        </Toolbar>
      </AppBar>

      <Drawer
        variant="permanent"
        sx={{
          width: DRAWER_WIDTH,
          flexShrink: 0,
          display: { xs: "none", sm: "block" },
          [`& .MuiDrawer-paper`]: {
            width: DRAWER_WIDTH,
            boxSizing: "border-box",
            borderRight: "1px solid",
            borderColor: "divider",
          },
        }}
      >
        <Toolbar sx={{ minHeight: { xs: 56, sm: 64 } }} />
        <Box sx={{ px: 2, pb: 2 }}>
          <Typography
            variant="overline"
            color="text.secondary"
            sx={{ fontWeight: 700, letterSpacing: 1.2, fontSize: "0.65rem" }}
          >
            Workloads
          </Typography>
        </Box>
        <List sx={{ px: 1 }}>
          {navItems.map((item) => (
            <ListItemButton
              key={item.path}
              component={Link}
              to={item.path}
              selected={location.pathname === item.path}
              sx={{
                borderRadius: 1,
                mb: 0.5,
                "&.Mui-selected": {
                  bgcolor: "action.selected",
                  borderLeft: `3px solid ${fabricBrand}`,
                },
              }}
            >
              <ListItemIcon sx={{ minWidth: 40, color: "primary.main" }}>
                {item.icon}
              </ListItemIcon>
              <ListItemText
                primary={item.label}
                secondary={item.description}
                primaryTypographyProps={{ fontWeight: 600, fontSize: "0.875rem" }}
                secondaryTypographyProps={{ fontSize: "0.75rem" }}
              />
            </ListItemButton>
          ))}
        </List>
        <Divider sx={{ mx: 2, my: 2 }} />
        <Box sx={{ px: 2 }}>
          <Typography variant="caption" color="text.secondary">
            Plan-only for the wizard — implementation runs separately after you approve the plan.
          </Typography>
        </Box>
      </Drawer>

      <Box
        component="main"
        sx={{
          flexGrow: 1,
          width: { sm: `calc(100% - ${DRAWER_WIDTH}px)` },
          minHeight: "100vh",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <Toolbar sx={{ minHeight: { xs: 56, sm: 64 } }} />
        <Box sx={{ flex: 1, px: { xs: 2, sm: 3, md: 4 }, pb: 4 }}>
          <PageContainer maxWidth={1080}>{children}</PageContainer>
        </Box>
      </Box>
    </Box>
  );
}
