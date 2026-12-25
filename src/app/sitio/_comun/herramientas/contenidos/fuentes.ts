/** Fuentes oficiales que citan las herramientas (revisadas el 24 de diciembre de 2026). */

const senado = (archivo: string) => `http://www.secretariasenado.gov.co/senado/basedoc/${archivo}.html`;

export const F = {
  cst: { texto: "Código Sustantivo del Trabajo", url: senado("codigo_sustantivo_trabajo") },
  ley2466: { texto: "Ley 2466 de 2025 (reforma laboral)", url: senado("ley_2466_2025") },
  ley2101: { texto: "Ley 2101 de 2021 (jornada de 42 horas)", url: senado("ley_2101_2021") },
  ley797: { texto: "Ley 797 de 2003 (solidaridad pensional)", url: senado("ley_0797_2003") },
  ley100: { texto: "Ley 100 de 1993 (seguridad social)", url: senado("ley_0100_1993") },
  ley546: { texto: "Ley 546 de 1999 (vivienda)", url: senado("ley_0546_1999") },
  ley2277: { texto: "Ley 2277 de 2022 (4×1000)", url: senado("ley_2277_2022") },
  ley1555: { texto: "Ley 1555 de 2012 (prepago de créditos)", url: senado("ley_1555_2012") },
  ley1788: { texto: "Ley 1788 de 2016 (prima del servicio doméstico)", url: senado("ley_1788_2016") },
  decretos2027: {
    texto: "Decretos 1985 y 1986 de 2026 (mínimo y auxilio 2027)",
    url: "https://www.elpais.com.co/colombia/oficializan-el-salario-minimo-y-el-auxilio-de-transporte-para-2027-asi-queda-el-ingreso-base-2312.html",
  },
  uvt: { texto: "Proyecto de la DIAN para la UVT 2027", url: "https://www.larepublica.co/economia/la-dian-plantea-subir-la-uvt-a-55-673-en-2027-un-aumento-de-6-3-frente-a-este-ano-4535269" },
  mintrabajo: { texto: "Ministerio del Trabajo", url: "https://www.mintrabajo.gov.co" },
  superfinanciera: { texto: "Superintendencia Financiera", url: "https://www.superfinanciera.gov.co" },
  fogafin: { texto: "Fogafín (seguro de depósitos)", url: "https://www.fogafin.gov.co" },
  dian: { texto: "DIAN", url: "https://www.dian.gov.co" },
} as const;

export const ACTUALIZADO = "24 de diciembre de 2026";
