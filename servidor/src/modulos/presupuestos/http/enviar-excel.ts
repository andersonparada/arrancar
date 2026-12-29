import type { FastifyReply } from 'fastify';

const TIPO_EXCEL = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export function enviarExcel(respuesta: FastifyReply, nombre: string, contenido: Buffer) {
  return respuesta
    .header('Content-Type', TIPO_EXCEL)
    .header('Content-Disposition', `attachment; filename="${nombre}.xlsx"`)
    .send(contenido);
}
