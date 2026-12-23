import type { ConceptoDeGastoOfrecido, ConceptosDeGasto } from '../aplicacion/puertos/conceptos-de-gasto.js';
import type { PreferenciasDeSalidas, ProcedenciaPropuesta } from '../aplicacion/puertos/preferencias-de-salidas.js';
import type { CausaDeDescarte } from '../dominio/descarte.js';

export class ConceptosEnMemoria implements ConceptosDeGasto {
  lista: ConceptoDeGastoOfrecido[] = [{ id: 'gasto-1', nombre: 'Reparaciones' }];

  async ofrecidos(): Promise<ConceptoDeGastoOfrecido[]> {
    return this.lista;
  }

  async nombre(conceptoId: string): Promise<string | null> {
    return this.lista.find((concepto) => concepto.id === conceptoId)?.nombre ?? null;
  }

  async propuestoParaCompra(): Promise<string | null> {
    return null;
  }

  async propuestoParaClase(): Promise<string | null> {
    return null;
  }
}

export class PreferenciasFijas implements PreferenciasDeSalidas {
  causa: CausaDeDescarte | null = 'saldos_iniciales';
  procedencia: ProcedenciaPropuesta = 'segun_clase';
  notaSinMarca = true;
  notaDeFacturaCapitalizada = true;

  async causaPropuesta() {
    return this.causa;
  }

  async procedenciaPropuesta() {
    return this.procedencia;
  }

  async avisaNotaSinMarca() {
    return this.notaSinMarca;
  }

  async avisaNotaDeFacturaCapitalizada() {
    return this.notaDeFacturaCapitalizada;
  }
}
