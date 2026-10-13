import { z } from "zod";

export const interestLeadSchema = z.object({
  full_name: z.string().trim().min(2, "Ingresa tu nombre completo.").max(100, "El nombre es demasiado largo."),
  email: z.string().trim().toLowerCase().email("Ingresa un correo válido.").max(254),
  whatsapp: z.string().trim().max(30, "El número es demasiado largo."),
  profile_type: z.enum(["learner", "instructor"]),
  interests: z.string().trim().max(300, "Cuéntanoslo en menos de 300 caracteres."),
  message: z.string().trim().max(1000, "El mensaje debe tener menos de 1000 caracteres."),
});

export type InterestLeadInput = z.infer<typeof interestLeadSchema>;
