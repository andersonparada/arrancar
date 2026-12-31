import { z } from 'zod';
import { USOS_DE_CONEXION } from '../dominio/conexion.js';

const nombre = z.string().trim().min(1, 'Escriba un nombre.').max(80);
const fechaDelContrato = z.iso.date().nullish();

export const esquemaConexion = z.object({
  nombre,
  certificador: z.string().regex(/^[a-z][a-z0-9-]{1,30}$/),
  uso: z.enum(USOS_DE_CONEXION),
  fechaDelContrato,
});

export const esquemaEdicionDeConexion = z.object({ nombre, fechaDelContrato });

export const esquemaCredenciales = z.object({
  contrasena: z.string().min(1, 'Escriba su contraseña.').max(200),
  credenciales: z.record(z.string().max(40), z.string().trim().min(1).max(500)),
});

export const esquemaParamsConexion = z.object({ conexionId: z.uuid() });

export const esquemaReemplazo = z.object({ nuevaId: z.uuid('Elija la conexión nueva.') });

export const esquemaFacturaDePrueba = z.object({
  codigoDeEstablecimiento: z.number().int().min(1).max(9999).default(1),
});

export const esquemaReanudacion = z.object({ motivo: z.string().trim().min(5, 'Explique un poco más.').max(300) });
