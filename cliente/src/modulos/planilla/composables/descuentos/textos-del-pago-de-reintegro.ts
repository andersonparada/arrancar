/** Lo que se le dice a quien registra o paga un reintegro: cómo salió el dinero y por qué no puede elegir de dónde. */
import type { AbonoConAdvertencias } from '../../servicios/descuentos.tipos';
import { avisoSinPermisoDeMedios } from '../pagos/opciones-de-medios';

const EXITOS: Partial<Record<AbonoConAdvertencias['forma'], string>> = {
  por_banco: 'Reintegro registrado por pagar: el dinero todavía no sale.',
  transferencia: 'Reintegro pagado por transferencia.',
  efectivo: 'Reintegro pagado en efectivo. Imprima la constancia para que la firmen.',
};

/** La forma es la que devolvió el servidor, no la elegida: «con la planilla» puede haberla decidido la empresa. */
export function exitoDelReintegro(
  { forma, numeroDeCheque }: Pick<AbonoConAdvertencias, 'forma' | 'numeroDeCheque'>,
  conElFiniquito = false,
): string {
  if (forma === 'en_planilla') {
    const donde = conElFiniquito ? 'con el finiquito o en una planilla complementaria' : 'con la próxima planilla';
    return `Reintegro registrado: se devuelve ${donde}.`;
  }
  if (forma !== 'cheque') return EXITOS[forma] ?? 'Reintegro registrado.';
  return `Reintegro pagado con ${numeroDeCheque ? `el cheque N.º ${numeroDeCheque}` : 'cheque'}.`;
}

/** Por qué no hay de dónde sacar el dinero: falta un permiso o no hay cuenta o chequera que esta persona pueda usar. */
export function avisoSinMedios(
  forma: 'transferencia' | 'cheque',
  { puede, queHagaOtra }: { puede: (permiso: string) => boolean; queHagaOtra: string },
): string {
  const sinPermiso = avisoSinPermisoDeMedios(forma === 'cheque' ? 'cheques' : 'transferencia', {
    cuentas: puede('bancos.cuentas-bancarias.ver'),
    chequeras: puede('bancos.chequeras.ver'),
  });
  if (sinPermiso) return sinPermiso;
  const que = forma === 'cheque' ? 'chequeras con cheques disponibles' : 'cuentas en quetzales';
  return `No hay ${que} que usted pueda usar. Pida acceso a la cuenta o que otra persona ${queHagaOtra} el reintegro.`;
}
