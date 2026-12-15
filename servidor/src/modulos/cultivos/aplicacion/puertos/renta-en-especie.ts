import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { ContratoDeRenta } from '../../../core/contratos/parcelas.contratos.js';
import type { PoliticaDeRenta } from '../../dominio/politica-de-renta.js';
import type { AvisoDeRentaEnEspecie } from '../../dominio/aviso-de-renta-en-especie.js';
import type { RentaVigenteDeContrato } from '../../dominio/reglas-de-cambio-de-contrato.js';

/** Lo que Cultivos pregunta a Parcelas (por el mediador, en la transacción de quien pregunta). */
export interface ContratosDeRenta {
  /** @throws RecursoNoEncontrado si el contrato no existe o el operador no lo ve. */
  obtener(operador: Operador, contratoId: string): Promise<ContratoDeRenta>;
  /** Los contratos recibidos con renta en especie, vigentes en la fecha, sobre alguna de esas parcelas. */
  enEspecieDeParcelas(operador: Operador, entrada: { parcelaIds: string[]; fecha: string }): Promise<ContratoDeRenta[]>;
}

/** Cómo la empresa quiere la renta en especie: sus cinco variables de configuración, a nivel de empresa. */
export interface ConfiguracionDeRenta {
  politica(operador: Operador): Promise<PoliticaDeRenta>;
}

/** Los avisos de R-11 de los costos de un ciclo: la renta en especie que todavía no entra al costo. */
export interface AvisosDeRentaDelCiclo {
  deCiclo(operador: Operador, cicloId: string): Promise<AvisoDeRentaEnEspecie[]>;
}

/** Las rentas devengadas de un contrato, leídas sin la RLS de localidad: quien edita el contrato puede no ver el ciclo (S-1). */
export interface RentasDeContrato {
  vigentesDe(contratoId: string): Promise<RentaVigenteDeContrato[]>;
}
