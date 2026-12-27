/** Lo que las pruebas de lo recogido por la apertura hacen con los anticipos (CT-ORI-r2b). */
import { RUTA_DE_ANTICIPOS, type EscenarioDeAnticipos } from './cuentas-por-liquidar-anticipos.js';
import { exigir } from './lo-recogido-de-caja-y-anticipos.js';

export const devolver = (monto: string) => ({ devuelto: monto, referencia: 'BOL-1' });

export class AccionesDeAnticipos {
  constructor(
    private readonly e: EscenarioDeAnticipos,
    private readonly beneficiario: string,
  ) {}

  entregar = async (monto: string): Promise<string> => {
    const datos = this.e.conNota(this.beneficiario, monto, { fechaLimite: '2026-12-31' });
    return (await this.e.entregar(datos)).id as string;
  };

  liquidar = (anticipoId: string, cuerpo: object) => () =>
    this.post(`/${anticipoId}/liquidar`, { devuelto: '0.00', noLiquidado: '0.00', ...cuerpo });

  reabrir = (anticipoId: string) => () => this.post(`/${anticipoId}/reabrir`, { motivo: 'Faltaba una factura' });

  gastar = async (anticipoId: string, monto: string) =>
    exigir(
      await this.post(`/${anticipoId}/gastos/sin-documento`, {
        monto,
        descripcion: 'Taxi',
        pagadoA: 'Taxista',
        conceptoDeGastoId: this.e.conceptoDeGastoId,
        motivoSinDocumento: 'No dio factura',
      }),
    );

  private post(ruta: string, cuerpo: object) {
    return this.e.propietario().post(`${RUTA_DE_ANTICIPOS}${ruta}`, cuerpo);
  }
}
