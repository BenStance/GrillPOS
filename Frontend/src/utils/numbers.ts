export const formatNumber=(value:number|string,locale='en-TZ')=>new Intl.NumberFormat(locale).format(Number(value));
