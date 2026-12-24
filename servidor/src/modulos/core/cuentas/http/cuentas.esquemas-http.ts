import { z } from 'zod';
import {
  correoOpcional,
  nitDeEmpresaOpcional,
  nombresYApellidos,
  textoObligatorio,
} from '../../compartido/http/esquemas-comunes.js';
import { nombreUsuario } from '../../identidad/http/usuarios.esquemas-http.js';

const camposDelAlta = z.object({
  nombreCuenta: textoObligatorio(120),
  empresa: z.object({
    nombre: textoObligatorio(120),
    nit: nitDeEmpresaOpcional,
  }),
  propietario: z.object({
    ...nombresYApellidos,
    /**
     * Vacío: se crea un usuario nuevo con nombre generado. Con valor: si ya existe
     * se reutiliza (p. ej. alguien que ya es dueño de otra cuenta); si no, se crea con ese nombre.
     */
    usuario: nombreUsuario.optional(),
    correo: correoOpcional,
    /** Obligatoria solo si el usuario es nuevo; si ya existe, conserva la suya. */
    contrasena: z.string().min(10, 'Use al menos 10 caracteres.').max(200).optional(),
  }),
  modulos: z.array(z.string()).default([]),
  /** «¿Esta persona es el dueño o representante legal?»: sin respuesta por omisión. */
  propietarioEsElDueno: z.boolean('Conteste si es el dueño o representante legal.'),
  motivoDeDueno: z.string().trim().min(5, 'Explique en al menos 5 caracteres.').max(300).optional(),
});

export const esquemaAltaCuenta = camposDelAlta.refine(
  ({ propietarioEsElDueno, motivoDeDueno }) => !propietarioEsElDueno || !!motivoDeDueno,
  { path: ['motivoDeDueno'], message: 'Diga quién lo pidió y con qué se comprobó.' },
);

export const esquemaCambioCuenta = z.object({
  nombre: textoObligatorio(120).optional(),
  activa: z.boolean().optional(),
});

export const esquemaParamsCuenta = z.object({ cuentaId: z.uuid() });
export const esquemaParamsModuloCuenta = z.object({ cuentaId: z.uuid(), clave: z.string().min(1) });

export type AltaCuenta = z.infer<typeof esquemaAltaCuenta>;
export type CambioCuenta = z.infer<typeof esquemaCambioCuenta>;
export type ParamsCuenta = z.infer<typeof esquemaParamsCuenta>;
export type ParamsModuloCuenta = z.infer<typeof esquemaParamsModuloCuenta>;
