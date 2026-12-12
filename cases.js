// Cases have independent outcomes so two backends agreeing on a failure don't pass.
const main = body => 'def main : IO Unit := do\n' + body;
export const cases = [
  {id:'kernel-accept', source:'theorem t (xs : List Nat) : xs.reverse.reverse = xs := by simp\n', exitCode:0, out:''},
  {id:'kernel-reject', source:'theorem t : (2 : Nat) = 3 := by\n  rfl\n', exitCode:1, error:/error[\s(:]/},
  {id:'parse-reject', source:'def t : Nat := )\n', exitCode:1, error:/unexpected token/},
  {id:'unknown-identifier', source:'#check not_a_real_binding\n', exitCode:1, error:/Unknown identifier/},
  {id:'large-nat', source:'#eval (2^130 + 1 : Nat)\n', exitCode:0, out:'1361129467683753853853498429727072845825\n'},
  {id:'saturating-subtraction', source:'#eval ((3 : Nat) - 5)\n', exitCode:0, out:'0\n'},
  {id:'signed-int', source:'#eval ((-19 : Int) + 4)\n', exitCode:0, out:'-15\n'},
  {id:'word-wrap', source:'#eval ((4294967295 : UInt32) + 3)\n', exitCode:0, out:'2\n'},
  {id:'bitvector-wrap', source:'#eval (((250 : BitVec 8) + 10).toNat)\n', exitCode:0, out:'4\n'},
  {id:'unicode', mode:'run', source:main('  IO.println "λ → 안녕 🚀"\n'), exitCode:0, out:'λ → 안녕 🚀\n'},
  {id:'stdout-program', mode:'run', source:main('  IO.println ((List.range 6).foldl (· + ·) 0)\n'), exitCode:0, out:'15\n'},
  {id:'program-exit', mode:'run', source:'def main : IO UInt32 := pure 7\n', exitCode:7, out:''},
  {id:'warning', source:'theorem placeholder : False := by sorry\n', exitCode:0, error:/warning: declaration uses/},
];
for (let i=0;i<8;i++) {
  const a=2n**BigInt(66+i)+BigInt(17*i+3), b=BigInt(513+2*i);
  cases.push({id:'nat-div-mod-'+i, source:`#eval (${a} / ${b}, ${a} % ${b})\n`,
    exitCode:0,out:`(${a/b}, ${a%b})\n`});
}
