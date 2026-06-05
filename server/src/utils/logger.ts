import dayjs from 'dayjs';

type LogLevel = 'info' | 'warn' | 'error' | 'debug' | 'success';

interface LogColors {
  [key: string]: string;
}

const COLORS: LogColors = {
  reset: '\x1b[0m',
  bright: '\x1b[1m',
  dim: '\x1b[2m',
  underscore: '\x1b[4m',
  blink: '\x1b[5m',
  reverse: '\x1b[7m',
  hidden: '\x1b[8m',

  black: '\x1b[30m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  magenta: '\x1b[35m',
  cyan: '\x1b[36m',
  white: '\x1b[37m',

  bgBlack: '\x1b[40m',
  bgRed: '\x1b[41m',
  bgGreen: '\x1b[42m',
  bgYellow: '\x1b[43m',
  bgBlue: '\x1b[44m',
  bgMagenta: '\x1b[45m',
  bgCyan: '\x1b[46m',
  bgWhite: '\x1b[47m',
};

const LEVEL_COLORS: Record<LogLevel, string> = {
  info: COLORS.cyan,
  warn: COLORS.yellow,
  error: COLORS.red,
  debug: COLORS.magenta,
  success: COLORS.green,
};

const LEVEL_LABELS: Record<LogLevel, string> = {
  info: 'INFO',
  warn: 'WARN',
  error: 'ERROR',
  debug: 'DEBUG',
  success: 'SUCCESS',
};

const getTimestamp = (): string => {
  return dayjs().format('YYYY-MM-DD HH:mm:ss.SSS');
};

const formatMessage = (level: LogLevel, message: string, ...args: any[]): string => {
  const timestamp = getTimestamp();
  const color = LEVEL_COLORS[level];
  const label = LEVEL_LABELS[level].padEnd(7);

  let formatted = `${COLORS.dim}[${timestamp}]${COLORS.reset} ${color}[${label}]${COLORS.reset} ${message}`;

  if (args.length > 0) {
    const formattedArgs = args.map(arg => {
      if (typeof arg === 'object') {
        return JSON.stringify(arg, null, 2);
      }
      return String(arg);
    }).join(' ');
    formatted += ` ${formattedArgs}`;
  }

  return formatted;
};

class Logger {
  private level: LogLevel;

  constructor(level: LogLevel = 'info') {
    this.level = level;
  }

  private shouldLog(level: LogLevel): boolean {
    const levels: LogLevel[] = ['debug', 'info', 'success', 'warn', 'error'];
    const currentLevelIndex = levels.indexOf(this.level);
    const messageLevelIndex = levels.indexOf(level);
    return messageLevelIndex >= currentLevelIndex;
  }

  info(message: string, ...args: any[]): void {
    if (this.shouldLog('info')) {
      console.log(formatMessage('info', message, ...args));
    }
  }

  warn(message: string, ...args: any[]): void {
    if (this.shouldLog('warn')) {
      console.warn(formatMessage('warn', message, ...args));
    }
  }

  error(message: string, ...args: any[]): void {
    if (this.shouldLog('error')) {
      console.error(formatMessage('error', message, ...args));
    }
  }

  debug(message: string, ...args: any[]): void {
    if (this.shouldLog('debug')) {
      console.debug(formatMessage('debug', message, ...args));
    }
  }

  success(message: string, ...args: any[]): void {
    if (this.shouldLog('success')) {
      console.log(formatMessage('success', message, ...args));
    }
  }

  log(level: LogLevel, message: string, ...args: any[]): void {
    switch (level) {
      case 'info':
        this.info(message, ...args);
        break;
      case 'warn':
        this.warn(message, ...args);
        break;
      case 'error':
        this.error(message, ...args);
        break;
      case 'debug':
        this.debug(message, ...args);
        break;
      case 'success':
        this.success(message, ...args);
        break;
    }
  }

  setLevel(level: LogLevel): void {
    this.level = level;
  }
}

export const logger = new Logger(process.env.NODE_ENV === 'development' ? 'debug' : 'info');

export default logger;
