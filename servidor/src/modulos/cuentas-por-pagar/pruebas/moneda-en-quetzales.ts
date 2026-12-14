/** Los campos de moneda de un documento en quetzales (tipo uno y equivalentes iguales a los montos), para las pruebas. */
export const enQuetzales = (totalCentavos: number, retencionesCentavos: number) => ({
  moneda: 'GTQ',
  tipoDeCambio: '1',
  fechaDelTipoDeCambio: null,
  totalEnQuetzalesCentavos: totalCentavos,
  retencionesEnQuetzalesCentavos: retencionesCentavos,
});
