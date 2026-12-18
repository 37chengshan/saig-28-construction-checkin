export type CompareStatus = 'match'|'review'|'mismatch'
export interface CompareResult { score:number; status:CompareStatus; meanDifference:number; luminanceDifference:number; changedRatio:number; histogramDifference:number }
export declare function compareSamples(reference: Uint8ClampedArray|number[], actual: Uint8ClampedArray|number[]): CompareResult
export declare function sampleImage(source: string, size?: number): Promise<Uint8ClampedArray>
export declare function compareImages(referenceSource: string, actualSource: string): Promise<CompareResult>
