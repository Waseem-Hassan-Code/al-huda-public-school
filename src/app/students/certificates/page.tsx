"use client";

// Certificates hub: every certificate type as a card, grouped by category.

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Avatar, Box, Button, Card, CardActionArea, CardContent, Chip, Grid, Paper, Typography, alpha } from "@mui/material";
import { WorkspacePremium as CertIcon, ChevronRight } from "@mui/icons-material";
import MainLayout from "@/components/layout/MainLayout";
import Emblem from "@/components/certificates/Emblem";
import { CERT_CATEGORIES, CERTIFICATES } from "@/components/certificates/catalog";

export default function CertificatesPage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  useEffect(() => {
    setQuery(window.location.search);
  }, []);

  return (
    <MainLayout>
      <Box sx={{ p: { xs: 2, md: 3 } }}>
        <Paper
          elevation={0}
          sx={{
            p: { xs: 2.5, md: 3 },
            mb: 3,
            borderRadius: 3,
            color: "white",
            background: "linear-gradient(120deg, var(--hero-from) 0%, var(--hero-mid) 60%, var(--hero-to) 100%)",
            display: "flex",
            alignItems: "center",
            gap: 2,
            position: "relative",
            overflow: "hidden",
          }}
        >
          <Avatar sx={{ width: 52, height: 52, bgcolor: "rgba(255,255,255,0.15)" }}>
            <CertIcon />
          </Avatar>
          <Box sx={{ flex: 1 }}>
            <Typography variant="h4" fontWeight={800}>
              Certificates
            </Typography>
            <Typography sx={{ opacity: 0.85 }}>
              Choose a certificate, pick the students (one, a section, a whole class or several classes) and print them all at once.
            </Typography>
          </Box>
          <Box sx={{ display: { xs: "none", md: "flex" }, gap: 1, opacity: 0.95 }}>
            <Emblem icon="trophy" color="#1b5e20" size={64} />
            <Emblem icon="singing" color="#6a1b9a" size={64} />
            <Emblem icon="writing" color="#8d3b12" size={64} />
          </Box>
        </Paper>

        {CERT_CATEGORIES.map((cat) => (
          <Box key={cat} sx={{ mb: 4 }}>
            <Typography variant="overline" sx={{ fontWeight: 800, letterSpacing: 1.5, color: "text.secondary" }}>
              {cat}
            </Typography>
            <Grid container spacing={2.5} sx={{ mt: 0 }}>
              {CERTIFICATES.filter((c) => c.category === cat).map((c) => (
                <Grid key={c.id} size={{ xs: 12, sm: 6, md: 4, xl: 3 }}>
                  <Card
                    sx={{
                      height: "100%",
                      borderRadius: 3,
                      overflow: "hidden",
                      transition: "transform .2s, box-shadow .2s",
                      "&:hover": { transform: "translateY(-3px)", boxShadow: `0 14px 34px ${alpha(c.theme.primary, 0.22)}` },
                    }}
                  >
                    <CardActionArea onClick={() => router.push(`/students/certificates/${c.id}${query}`)} sx={{ height: "100%" }}>
                      <Box
                        sx={{
                          height: 132,
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          position: "relative",
                          background: `radial-gradient(circle at 50% 120%, ${alpha(c.theme.primary, 0.35)}, transparent 60%), linear-gradient(135deg, ${c.theme.tint}, #fff)`,
                          borderBottom: `3px solid ${c.theme.accent}`,
                        }}
                      >
                        <Box sx={{ position: "absolute", inset: 8, border: `1px solid ${alpha(c.theme.accent, 0.6)}`, borderRadius: 2 }} />
                        <Emblem icon={c.icon} color={c.theme.primary} accent={c.theme.accent} size={c.layout === "award" ? 78 : 70} ribbons={c.layout === "award"} />
                      </Box>
                      <CardContent>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 0.5 }}>
                          <Typography fontWeight={800} sx={{ flex: 1 }}>
                            {c.title}
                          </Typography>
                          <Chip
                            size="small"
                            label={c.layout === "award" ? "A4 landscape" : "A4 portrait"}
                            sx={{ height: 20, fontSize: 10.5, fontWeight: 700, bgcolor: alpha(c.theme.primary, 0.1), color: c.theme.primary }}
                          />
                        </Box>
                        <Typography variant="body2" color="text.secondary" sx={{ minHeight: 40 }}>
                          {c.description}
                        </Typography>
                        <Button size="small" endIcon={<ChevronRight />} sx={{ mt: 1, px: 0, color: c.theme.primary }} component="span">
                          Create
                        </Button>
                      </CardContent>
                    </CardActionArea>
                  </Card>
                </Grid>
              ))}
            </Grid>
          </Box>
        ))}
      </Box>
    </MainLayout>
  );
}
