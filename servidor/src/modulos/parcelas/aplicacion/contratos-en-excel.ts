import type { ContratoDto } from './dto/contrato.dto.js';
import type { DatosDeContrato } from '../dominio/datos-de-contrato.js';

const SEPARADOR = ';';

/** Un contrato exportado: sus datos, con los códigos de sus parcelas separados con «;». */
export type FilaDeContratoEnExcel = ContratoDto & { parcelasCodigos: string };

/** Una fila importada: la contraparte se escribe por su NIT o su nombre, y las parcelas por su código. */
export type SolicitudDeContratoEnExcel = Omit<DatosDeContrato, 'contraparteId'> & {
  contraparte: string;
  parcelasCodigos: string;
};

/** Los códigos escritos en la celda, en mayúsculas y sin repetir espacios. */
export const codigosDeParcelas = (texto: string): string[] =>
  texto
    .split(SEPARADOR)
    .map((codigo) => codigo.trim().toUpperCase())
    .filter(Boolean);

/** Los códigos de las parcelas de un contrato, como se escriben en la celda. */
export const celdaDeParcelas = (contrato: Pick<ContratoDto, 'parcelas'>): string =>
  contrato.parcelas.map(({ codigo }) => codigo).join(`${SEPARADOR} `);
