export const formatCurrency=(value:number|string,currency='TZS',locale='en-TZ')=>new Intl.NumberFormat(locale,{style:'currency',currency}).format(Number(value));
