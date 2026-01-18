import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Shield, Camera, Lock, Play, CheckCircle2 } from "lucide-react";

const HeroSection = () => {
  const features = [
    "Authentification biométrique",
    "Surveillance IA temps réel",
    "Safe Exam Browser intégré",
  ];

  return (
    <section className="relative min-h-screen flex items-center pt-20 overflow-hidden">
      {/* Background Elements */}
      <div className="absolute inset-0 bg-gradient-to-br from-background via-background to-secondary/30" />
      <div className="absolute top-1/4 right-0 w-96 h-96 bg-primary/10 rounded-full blur-3xl" />
      <div className="absolute bottom-1/4 left-0 w-72 h-72 bg-accent/10 rounded-full blur-3xl" />

      {/* Grid Pattern */}
      <div 
        className="absolute inset-0 opacity-[0.02]"
        style={{
          backgroundImage: `url("data:image/svg+xml,%3Csvg width='60' height='60' viewBox='0 0 60 60' xmlns='http://www.w3.org/2000/svg'%3E%3Cg fill='none' fill-rule='evenodd'%3E%3Cg fill='%23000000' fill-opacity='1'%3E%3Cpath d='M36 34v-4h-2v4h-4v2h4v4h2v-4h4v-2h-4zm0-30V0h-2v4h-4v2h4v4h2V6h4V4h-4zM6 34v-4H4v4H0v2h4v4h2v-4h4v-2H6zM6 4V0H4v4H0v2h4v4h2V6h4V4H6z'/%3E%3C/g%3E%3C/g%3E%3C/svg%3E")`,
        }}
      />

      <div className="container mx-auto px-4 relative z-10">
        <div className="grid lg:grid-cols-2 gap-12 items-center">
          {/* Left Content */}
          <motion.div
            initial={{ opacity: 0, x: -50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8 }}
          >
            <div className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-primary/10 text-primary mb-6">
              <Shield className="w-4 h-4" />
              <span className="text-sm font-medium">Plateforme de Proctoring Sécurisée</span>
            </div>

            <h1 className="font-display text-4xl md:text-5xl lg:text-6xl font-bold text-foreground leading-tight mb-6">
              Examens en ligne{" "}
              <span className="text-gradient">sécurisés</span> et{" "}
              <span className="text-gradient">intègres</span>
            </h1>

            <p className="text-lg text-muted-foreground mb-8 max-w-xl">
              Surveillance intelligente par IA, authentification biométrique et 
              environnement verrouillé. La solution complète pour des examens 
              universitaires à distance en toute confiance.
            </p>

            <div className="flex flex-col sm:flex-row gap-4 mb-10">
              <Button variant="hero" size="xl">
                Demander une démo
                <Play className="w-5 h-5" />
              </Button>
              <Button variant="hero-outline" size="xl">
                En savoir plus
              </Button>
            </div>

            <div className="flex flex-wrap gap-4">
              {features.map((feature, index) => (
                <motion.div
                  key={feature}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 + index * 0.1 }}
                  className="flex items-center gap-2 text-sm text-muted-foreground"
                >
                  <CheckCircle2 className="w-4 h-4 text-accent" />
                  {feature}
                </motion.div>
              ))}
            </div>
          </motion.div>

          {/* Right Content - Proctoring Preview */}
          <motion.div
            initial={{ opacity: 0, x: 50 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="relative"
          >
            <div className="relative">
              {/* Main Card */}
              <div className="bg-card rounded-2xl shadow-2xl p-6 border border-border">
                {/* Webcam Preview */}
                <div className="relative rounded-xl overflow-hidden bg-navy aspect-video mb-4">
                  <div className="absolute inset-0 flex items-center justify-center">
                    <div className="text-center">
                      <div className="w-20 h-20 rounded-full border-4 border-dashed border-primary/50 flex items-center justify-center mb-3 mx-auto animate-pulse-glow">
                        <Camera className="w-8 h-8 text-primary" />
                      </div>
                      <p className="text-primary-foreground/80 text-sm">Détection faciale active</p>
                    </div>
                  </div>
                  
                  {/* Scan Line Animation */}
                  <div className="absolute left-0 right-0 h-0.5 bg-accent/50 animate-scan-line" />
                  
                  {/* Corner Brackets */}
                  <div className="absolute top-4 left-4 w-8 h-8 border-l-2 border-t-2 border-accent" />
                  <div className="absolute top-4 right-4 w-8 h-8 border-r-2 border-t-2 border-accent" />
                  <div className="absolute bottom-4 left-4 w-8 h-8 border-l-2 border-b-2 border-accent" />
                  <div className="absolute bottom-4 right-4 w-8 h-8 border-r-2 border-b-2 border-accent" />
                </div>

                {/* Status Bar */}
                <div className="flex items-center justify-between p-4 bg-secondary/50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-3 h-3 bg-success rounded-full animate-pulse" />
                    <span className="text-sm font-medium">Surveillance active</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Lock className="w-4 h-4 text-accent" />
                    <span className="text-sm text-muted-foreground">Environnement sécurisé</span>
                  </div>
                </div>
              </div>

              {/* Floating Elements */}
              <motion.div
                animate={{ y: [0, -10, 0] }}
                transition={{ duration: 3, repeat: Infinity }}
                className="absolute -top-6 -right-6 bg-card p-4 rounded-xl shadow-lg border border-border"
              >
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-success/20 flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4 text-success" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Identité vérifiée</p>
                    <p className="text-sm font-semibold">99.8% confiance</p>
                  </div>
                </div>
              </motion.div>

              <motion.div
                animate={{ y: [0, 10, 0] }}
                transition={{ duration: 4, repeat: Infinity }}
                className="absolute -bottom-4 -left-6 bg-card p-4 rounded-xl shadow-lg border border-border"
              >
                <div className="flex items-center gap-2">
                  <div className="w-8 h-8 rounded-full bg-primary/20 flex items-center justify-center">
                    <Shield className="w-4 h-4 text-primary" />
                  </div>
                  <div>
                    <p className="text-xs text-muted-foreground">Niveau de sécurité</p>
                    <p className="text-sm font-semibold text-accent">Maximum</p>
                  </div>
                </div>
              </motion.div>
            </div>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
