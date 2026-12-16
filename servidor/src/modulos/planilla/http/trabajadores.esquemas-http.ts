import { z } from 'zod';
import {
  decimalOpcional,
  enteroOpcional,
  fechaObligatoria,
  fechaOpcional,
  idObligatorio,
  idOpcional,
  opcionObligatoria,
  opcionOpcional,
  textoObligatorio,
  textoOpcional,
} from '../../core/compartido/http/esquemas-comunes.js';
import { FORMAS_DE_PAGO, SEXOS, TIPOS_DE_CUENTA } from '../dominio/datos-de-trabajador.js';
import { CAUSAS_DE_FIN, MODALIDADES_DEL_PLAZO } from '../dominio/datos-de-relacion.js';
import {
  CLASES_DE_TRABAJO,
  DESTINOS_DEL_COSTO,
  JORNADAS,
  TIPOS_DE_CONTRATO,
  TIPOS_DE_PAGO,
  UNIDADES_DEL_SALARIO,
} from '../dominio/datos-de-puesto.js';
import { ACTIVIDADES_DE_SALARIO_MINIMO } from '../dominio/salario-minimo.js';

const codigoObligatorio = z.string().regex(/^\d{2}$/, 'Código inválido: son dos dígitos, por ejemplo 01.');

const esquemaCuenta = z
  .object({
    banco: textoObligatorio(80),
    tipoDeCuenta: opcionObligatoria(TIPOS_DE_CUENTA),
    numeroDeCuenta: textoObligatorio(40),
  })
  .nullish();

/** La ficha: el código se propone solo si falta; la localidad y el grupo son los de la condición. */
const esquemaDatosDeTrabajador = z.object({
  terceroId: idObligatorio(),
  codigo: z.string().trim().max(20).default(''),
  sexo: opcionObligatoria(SEXOS),
  fechaDeNacimiento: fechaOpcional(),
  nacionalidad: z.literal('GT').default('GT'),
  estadoCivil: textoOpcional(20),
  hijos: enteroOpcional(),
  esMadre: z.boolean().default(false),
  vecindadDepartamentoCodigo: codigoObligatorio,
  vecindadMunicipioCodigo: codigoObligatorio,
  afiliadoIgss: z.boolean(),
  numeroDeAfiliacion: textoOpcional(20),
  motivoSinIgss: textoOpcional(300),
  formaDePago: opcionObligatoria(FORMAS_DE_PAGO),
  cuenta: esquemaCuenta,
});

export const esquemaRelacion = z.object({
  fechaDeInicio: fechaObligatoria(),
  /** Sin ella el servidor propone la antigüedad (§23.7.4). */
  antiguedadDesde: fechaOpcional(),
  /** Obligatorio si la antigüedad pedida difiere de la propuesta. */
  motivoDeLaAntiguedad: textoOpcional(300),
  tipoDeContrato: opcionObligatoria(TIPOS_DE_CONTRATO),
  modalidadDelPlazo: opcionOpcional(MODALIDADES_DEL_PLAZO),
  descripcionDelHecho: textoOpcional(300),
  fechaDeFinEstimada: fechaOpcional(),
  contratoEscrito: z.boolean().default(false),
  fechaDeCelebracion: fechaOpcional(),
  fechaDeEnvioADgt: fechaOpcional(),
  constanciaVerbalEntregadaEn: fechaOpcional(),
  observaciones: textoOpcional(300),
});

const esquemaConceptoDeCondicion = z.object({
  conceptoId: idObligatorio(),
  valor: decimalOpcional(4),
  cantidad: decimalOpcional(2),
  consentimientoEn: fechaOpcional(),
});

const esquemaAjustes = z
  .object({
    actividad: opcionObligatoria(ACTIVIDADES_DE_SALARIO_MINIMO),
    jornada: opcionObligatoria(JORNADAS),
    horasSemanales: decimalOpcional(1),
    tipoDePago: opcionObligatoria(TIPOS_DE_PAGO),
    claseDeTrabajo: opcionObligatoria(CLASES_DE_TRABAJO),
    salarioBase: decimalOpcional(2),
    unidadDelSalario: z
      .enum(UNIDADES_DEL_SALARIO)
      .nullish()
      .transform((v) => v ?? null),
    destinoDelCosto: opcionObligatoria(DESTINOS_DEL_COSTO),
  })
  .partial();

const camposDeCondicion = {
  puestoId: idObligatorio(),
  grupoDePagoId: idObligatorio(),
  localidadId: idObligatorio(),
  departamentoId: idOpcional(),
  ajustes: esquemaAjustes.optional(),
  conceptos: z.array(esquemaConceptoDeCondicion).max(40).optional(),
};

/** Una condición sin fecha: la del alta rige desde el inicio de la relación y la corrección no mueve la fecha. */
export const esquemaCondicionSinFecha = z.object(camposDeCondicion);
export const esquemaCondicion = z.object({ vigenteDesde: fechaObligatoria(), ...camposDeCondicion });

export const esquemaTrabajadorNuevo = z.object({
  trabajador: esquemaDatosDeTrabajador,
  relacion: esquemaRelacion,
  condicion: esquemaCondicionSinFecha,
  declaraMayoriaDeEdad: z.boolean().optional(),
});

/** La edición no toca la afiliación al IGSS: cambia por su propia ruta, con motivo (`CambiarAfiliacion`). */
export const esquemaEdicionDeTrabajador = esquemaDatosDeTrabajador
  .omit({ afiliadoIgss: true, numeroDeAfiliacion: true, motivoSinIgss: true })
  .extend({ esMadre: z.boolean().optional() });

export const esquemaReingreso = z.object({ relacion: esquemaRelacion, condicion: esquemaCondicionSinFecha });

export const esquemaTerminacion = z.object({
  fechaDeFin: fechaObligatoria(),
  causaDeFin: opcionObligatoria(CAUSAS_DE_FIN),
  /** Debe venir en `true`; sin ella el caso de uso responde `confirmacion_de_inamovilidad_requerida`. */
  confirmoSinInamovilidad: z.boolean().optional(),
  /** Obligatoria con renuncia o mutuo acuerdo: consta por escrito y firmado por el trabajador; queda en la auditoría. */
  constaPorEscrito: z.boolean().optional(),
});

/** Terminar de una vez a varias personas (hasta 500): quién, cuándo, por qué y la confirmación de que ninguna tiene inamovilidad. */
export const esquemaTerminacionEnLote = z.object({
  trabajadorIds: z.array(z.uuid()).min(1).max(500),
  fechaDeFin: fechaObligatoria(),
  /** Solo `fin_de_plazo_u_obra` (por omisión) o `despido_injustificado`: las demás causas se piden por persona. */
  causaDeFin: z.enum(CAUSAS_DE_FIN).optional(),
  /** Otra causa para algunas personas, por su identificador (p. ej. `renuncia` para quien no calza con el plazo). */
  causasPorTrabajador: z.record(z.uuid(), z.enum(CAUSAS_DE_FIN)).optional(),
  /** Las personas cuya renuncia o mutuo acuerdo consta por escrito y firmado por el trabajador. */
  constanciasPorEscrito: z.array(z.uuid()).max(500).optional(),
  confirmoSinInamovilidad: z.boolean().optional(),
});

export const esquemaAfiliacion = z.object({
  afiliadoIgss: z.boolean(),
  numeroDeAfiliacion: textoOpcional(20),
  motivoSinIgss: textoOpcional(300),
  motivo: z.string().trim().min(1, 'Campo obligatorio.').max(300),
});

/** Lo que se completa de una ficha de alta rápida; lo ausente se deja como está. */
export const esquemaCompletar = z
  .object({
    sexo: opcionObligatoria(SEXOS),
    fechaDeNacimiento: fechaObligatoria(),
    estadoCivil: textoOpcional(20),
    hijos: enteroOpcional(),
    vecindadDepartamentoCodigo: codigoObligatorio,
    vecindadMunicipioCodigo: codigoObligatorio,
    numeroDeAfiliacion: textoOpcional(20),
  })
  .partial();

const esquemaPersonaRapida = z.object({
  nombres: textoObligatorio(80),
  apellidos: z.string().trim().max(80).default(''),
  dpi: z
    .string()
    .trim()
    .max(20)
    .nullish()
    .transform((v) => v || null),
  nit: z
    .string()
    .trim()
    .max(20)
    .nullish()
    .transform((v) => v || null),
  sexo: opcionObligatoria(SEXOS),
  vecindadDepartamentoCodigo: codigoObligatorio,
  vecindadMunicipioCodigo: codigoObligatorio,
  fechaDeNacimiento: fechaOpcional(),
  declaraMayoriaDeEdad: z.boolean().default(false),
  esMadre: z.boolean().default(false),
});

export const esquemaAltaRapida = z.object({
  localidadId: idObligatorio(),
  puestoId: idObligatorio(),
  grupoDePagoId: idObligatorio(),
  fechaDeInicio: fechaObligatoria(),
  tipoDeContrato: opcionObligatoria(TIPOS_DE_CONTRATO).optional(),
  fechaDeFinEstimada: fechaOpcional(),
  descripcionDelHecho: textoOpcional(300),
  personas: z.array(esquemaPersonaRapida).min(1).max(200),
  claveDeIdempotencia: z.uuid(),
});

export const esquemaAplicacionDePuesto = z.object({
  vigenteDesde: fechaObligatoria(),
  condicionIds: z.array(idObligatorio()).min(1).max(500),
  llevarJornada: z.boolean().default(false),
  llevarActividad: z.boolean().default(false),
  claveDeIdempotencia: z.uuid(),
});

export const esquemaConsultaDeTrabajadores = z.object({
  activo: z.enum(['true', 'false']).optional(),
  datosIncompletos: z.enum(['true']).optional(),
});

export const esquemaConsultaDeVigentes = z.object({ fecha: fechaOpcional() });

export const esquemaParamsTrabajador = z.object({ trabajadorId: z.uuid() });
export const esquemaParamsCondicion = z.object({ condicionId: z.uuid() });
export const esquemaParamsPuestoAplicado = z.object({ puestoId: z.uuid() });

export type TrabajadorNuevo = z.infer<typeof esquemaTrabajadorNuevo>;
export type EdicionSolicitada = z.infer<typeof esquemaEdicionDeTrabajador>;
export type ReingresoSolicitado = z.infer<typeof esquemaReingreso>;
export type TerminacionSolicitada = z.infer<typeof esquemaTerminacion>;
export type TerminacionEnLoteSolicitada = z.infer<typeof esquemaTerminacionEnLote>;
export type AfiliacionSolicitada = z.infer<typeof esquemaAfiliacion>;
export type CompletarSolicitado = z.infer<typeof esquemaCompletar>;
export type AltaRapidaSolicitada = z.infer<typeof esquemaAltaRapida>;
export type AplicacionSolicitada = z.infer<typeof esquemaAplicacionDePuesto>;
export type CondicionSolicitada = z.infer<typeof esquemaCondicion>;
export type CondicionSinFechaSolicitada = z.infer<typeof esquemaCondicionSinFecha>;
export type ConsultaDeTrabajadores = z.infer<typeof esquemaConsultaDeTrabajadores>;
export type ConsultaDeVigentes = z.infer<typeof esquemaConsultaDeVigentes>;
export type ParamsTrabajador = z.infer<typeof esquemaParamsTrabajador>;
export type ParamsCondicion = z.infer<typeof esquemaParamsCondicion>;
export type ParamsPuestoAplicado = z.infer<typeof esquemaParamsPuestoAplicado>;
