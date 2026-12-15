export type GradeBand = "1-2" | "3-4" | "5-6";
export interface PoemLesson {
 id:string; title:string; subtitle:string; gradeBand?:"1-2"|"3-4"|"5-6"; objectiveIds?:string[];
 poet:{name:string;dynasty:string;dates?:string;courtesyName?:string;introduction:string};
 originalText:string[];
 vocabulary:{term:string;explanation:string}[];
 translation:string; appreciation:string; culturalContext:string;
 learningObjectives:string[];
 textbookMappings:{edition:string;grade:number;term:"first"|"second";status:"verified"|"pending";note?:string}[];
 verification:"verified-text"|"textbook-mapping-pending"|"editorial-review-pending";
 sources:{label:string;url:string;purpose:"poem-text"|"author-context"|"textbook-mapping"}[];
 challenges:{id:string;subject:"math";gradeBand:GradeBand;context:string;question:string;answer:number;explanation:string;learningObjective:string}[];
}