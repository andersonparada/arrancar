import type { FastifyRequest } from 'fastify';
import type { z } from 'zod';
import { operadorDe } from '../../core/compartido/http/operador-de-la-solicitud.js';
import type { ConvertirTablaDeCoordenadas } from '../aplicacion/casos-uso/dibujos/convertir-tabla.js';
import type { LeerArchivoDeKml } from '../aplicacion/casos-uso/dibujos/leer-archivo-de-kml.js';
import type { esquemaParamsDeParcelaDibujo, esquemaTabla } from './dibujos.esquemas-http.js';
import { leerKmlSubido } from './leer-kml-subido.js';

type DeParcela = { Params: z.infer<typeof esquemaParamsDeParcelaDibujo> };

export interface CasosDeUsoDeFiguras {
  leerKml: LeerArchivoDeKml;
  convertirTabla: ConvertirTablaDeCoordenadas;
}

/** Lo que se muestra antes de guardar un dibujo que no se caminó. */
export class FigurasControlador {
  constructor(private readonly casosDeUso: CasosDeUsoDeFiguras) {}

  leerKml = async (solicitud: FastifyRequest<DeParcela>) =>
    this.casosDeUso.leerKml.ejecutar(operadorDe(solicitud), {
      parcelaId: solicitud.params.parcelaId,
      ...(await leerKmlSubido(solicitud)),
    });

  convertirTabla = (solicitud: FastifyRequest<DeParcela & { Body: z.infer<typeof esquemaTabla> }>) =>
    this.casosDeUso.convertirTabla.ejecutar(operadorDe(solicitud), {
      parcelaId: solicitud.params.parcelaId,
      filas: solicitud.body.filas,
    });
}
