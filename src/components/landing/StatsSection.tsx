import { motion } from "framer-motion";
import { Users, GraduationCap, Shield, Clock } from "lucide-react";

const stats = [
  {
    icon: Users,
    value: "500+",
    label: "Sessions simultanées",
    description: "Capacité de charge testée",
  },
  {
    icon: GraduationCap,
    value: "99.8%",
    label: "Précision biométrique",
    description: "Taux de reconnaissance faciale",
  },
  {
    icon: Shield,
    value: "<50ms",
    label: "Latence détection",
    description: "Analyse comportementale temps réel",
  },
  {
    icon: Clock,
    value: "24/7",
    label: "Disponibilité",
    description: "Infrastructure cloud redondante",
  },
];

const StatsSection = () => {
  return (
    <section className="py-16 bg-secondary/30">
      <div className="container mx-auto px-4">
        <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {stats.map((stat, index) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: index * 0.1 }}
              className="text-center"
            >
              <div className="inline-flex items-center justify-center w-14 h-14 rounded-xl bg-primary/10 text-primary mb-4">
                <stat.icon className="w-7 h-7" />
              </div>
              <div className="font-display text-4xl font-bold text-foreground mb-1">
                {stat.value}
              </div>
              <div className="font-semibold text-foreground mb-1">
                {stat.label}
              </div>
              <div className="text-sm text-muted-foreground">
                {stat.description}
              </div>
            </motion.div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default StatsSection;
